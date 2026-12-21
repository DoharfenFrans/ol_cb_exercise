import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeMcq, gradeOrder, gradeRubricPart, gradeQuestion, validateAnswer, applyHints, interpretScore, isAnswered, HINT_PENALTY, evalCriterion } from '../src/js/scoring.js';
import { crit } from '../src/js/content/helpers.js';
import { MODULES, MOCK } from '../src/js/content/index.js';

const single = { kind: 'mcq', multi: false, options: [{ id: 'a', correct: false }, { id: 'b', correct: true }, { id: 'c', correct: false }] };
const multi = { kind: 'mcq', multi: true, options: [{ id: 'a', correct: true }, { id: 'b', correct: true }, { id: 'c', correct: false }, { id: 'd', correct: true }] };

test('single-select MCQ is all or nothing', () => {
  assert.equal(gradeMcq(single, ['b']).ratio, 1);
  assert.equal(gradeMcq(single, ['a']).ratio, 0);
  assert.equal(gradeMcq(single, ['a', 'b']).ratio, 0);
  assert.equal(gradeMcq(single, []).ratio, 0);
});

test('multi-select uses set equality for exact and documented partial credit', () => {
  assert.equal(gradeMcq(multi, ['d', 'a', 'b']).exact, true);
  assert.equal(gradeMcq(multi, ['a', 'b']).ratio, 2 / 3);
  assert.equal(gradeMcq(multi, ['a', 'b', 'c']).ratio, 1 / 3);   // (2 right - 1 wrong) / 3
  assert.equal(gradeMcq(multi, ['c']).ratio, 0);                   // never negative
});

test('ordering credit is the share of correctly ordered pairs', () => {
  const q = { items: [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }] };
  assert.equal(gradeOrder(q, ['s1', 's2', 's3', 's4']).ratio, 1);
  assert.equal(gradeOrder(q, ['s4', 's3', 's2', 's1']).ratio, 0);
  assert.equal(gradeOrder(q, ['s2', 's1', 's3', 's4']).ratio, 5 / 6);
});

test('rubric: whitespace/case differences do not change a pattern match, comments are ignored for code', () => {
  const part = { input: 'code', lang: 'bash', criteria: [crit('x', 'uses getopts', 2, { any: [/getopts/] }, 'fix'), crit('y', 'no eval', 1, { none: [/\beval\b/] }, 'fix')] };
  assert.equal(gradeRubricPart(part, '  getopts   "n:" opt').earned, 3);
  assert.equal(gradeRubricPart(part, '# never use eval\ngetopts n: o').earned, 3, 'a comment mentioning eval must not fail the check');
  assert.equal(gradeRubricPart(part, 'eval "$x"; getopts n: o').earned, 2);
});

test('rubric: blank answers earn zero, even for "must not contain" checks', () => {
  const part = { input: 'code', lang: 'bash', criteria: [crit('y', 'no eval', 1, { none: [/eval/] }, 'fix'), crit('z', 'z', 1, { any: [/z/] }, 'fix')] };
  assert.equal(gradeRubricPart(part, '').earned, 0);
  assert.equal(gradeRubricPart(part, '   \n ').earned, 0);
});

test('rubric: short text answers are capped at 50% so keyword lists cannot score full', () => {
  const part = { input: 'text', minWords: 20, criteria: [crit('a', 'a', 5, { any: [/alpha/] }, 'f'), crit('b', 'b', 5, { any: [/beta/] }, 'f')] };
  const r = gradeRubricPart(part, 'alpha beta');
  assert.equal(r.earned, 5);
  assert.ok(r.notes.length === 1);
});

test('rubric: order criterion rewards in-order steps only', () => {
  const c = crit('o', 'sort then uniq', 4, { order: [/sort/, /uniq/] }, 'fix');
  assert.equal(evalCriterion(c, 'sort | uniq -c').earned, 4);
  assert.equal(evalCriterion(c, 'uniq -c | sort').earned, 2);
});

test('every reference answer scores full marks and an empty answer scores zero', () => {
  const all = [...MODULES.flatMap((m) => m.challenges), ...MOCK.sections.flatMap((s) => s.questions)];
  let checked = 0;
  for (const q of all.filter((x) => x.kind === 'rubric')) {
    for (const p of q.parts) {
      if (!p.reference) continue;
      const full = gradeRubricPart(p, p.reference.text);
      assert.ok(full.earned >= full.max - 1e-6, `${q.id}/${p.id} reference scores ${full.earned}/${full.max}: ${full.criteria.filter((c) => !c.met).map((c) => c.id)}`);
      assert.equal(gradeRubricPart(p, '').earned, 0, `${q.id}/${p.id} empty answer must score 0`);
      checked++;
    }
  }
  assert.ok(checked >= 20);
});

test('every MCQ: the correct option set scores 1, each wrong single pick scores below 1', () => {
  const all = [...MODULES.flatMap((m) => m.challenges), ...MOCK.sections.flatMap((s) => s.questions)].filter((q) => q.kind === 'mcq');
  for (const q of all) {
    assert.equal(gradeMcq(q, q.options.filter((o) => o.correct).map((o) => o.id)).ratio, 1, q.id);
    for (const o of q.options.filter((x) => !x.correct)) assert.ok(gradeMcq(q, [o.id]).ratio < 1, q.id);
  }
});

test('answer validation requires complete answers', () => {
  assert.equal(validateAnswer(single, []).ok, false);
  assert.equal(validateAnswer(single, ['a']).ok, true);
  const ord = { kind: 'order', items: [{ id: 's1' }, { id: 's2' }] };
  assert.equal(validateAnswer(ord, ['s1']).ok, false);
  const rub = { kind: 'rubric', parts: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] };
  assert.deepEqual(validateAnswer(rub, { parts: { a: 'x' } }).problems, ['"B" is empty.']);
  assert.equal(validateAnswer(rub, { parts: { a: 'x', b: ' ' } }).ok, false);
  assert.equal(isAnswered(rub, { parts: { a: ' ' } }), false);
  assert.equal(isAnswered(rub, { parts: { a: 'x' } }), true);
});

test('hints are visible in the score and capped, never zeroing a correct answer', () => {
  assert.equal(applyHints(1, 0).final, 1);
  assert.ok(Math.abs(applyHints(1, 1).final - (1 - HINT_PENALTY)) < 1e-9);
  assert.ok(Math.abs(applyHints(1, 5).final - 0.8) < 1e-9);
  assert.equal(applyHints(1, 2).hints, 2);
  assert.equal(applyHints(0, 2).final, 0);
});

test('score bands match the brief', () => {
  assert.equal(interpretScore(85).label, 'Strong readiness');
  assert.equal(interpretScore(84.9).band, '70-84');
  assert.equal(interpretScore(70).band, '70-84');
  assert.equal(interpretScore(55).band, '55-69');
  assert.equal(interpretScore(54.9).band, 'below 55');
});

test('spoken: self-review only counts when the transcript is long enough', () => {
  const q = MOCK.sections[5].questions[0];
  const checks = Object.fromEntries(q.selfReview.map((c) => [c.id, true]));
  assert.equal(gradeQuestion(q, { transcript: 'too short', checks }).ratio, 0);
  assert.equal(gradeQuestion(q, { transcript: Array(60).fill('word').join(' '), checks }).ratio, 1);
});

test('rubric: overly long answers lose 10% (short, structured answers score best)', () => {
  const part = { input: 'text', maxWords: 10, criteria: [crit('a', 'a', 10, { any: [/alpha/] }, 'f')] };
  assert.equal(gradeRubricPart(part, 'alpha short').earned, 10);
  const long = gradeRubricPart(part, 'alpha ' + Array(20).fill('filler').join(' '));
  assert.equal(long.earned, 9);
  assert.ok(long.notes[0].includes('long'));
});
