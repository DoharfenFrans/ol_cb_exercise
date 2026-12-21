import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, remainingMs, isExpired, sessionStatus, hasActiveSession, MOCK_DURATION_MS, elapsedMs, submissionTime } from '../src/js/timer.js';
import { formatClock } from '../src/js/util.js';
import { createStore } from '../src/js/store.js';
import { createMockController, scoreMock, SECTION_WEIGHTS } from '../src/js/mock.js';
import { MOCK } from '../src/js/content/index.js';

const T0 = 1_800_000_000_000;
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), raw: m }; };

test('duration is 105 minutes and deadline = start + duration (epoch ms)', () => {
  assert.equal(MOCK_DURATION_MS, 105 * 60 * 1000);
  const s = createSession(T0);
  assert.equal(s.startedAt, T0);
  assert.equal(s.deadlineAt, T0 + 6_300_000);
});

test('remaining = max(0, deadline - now), derived from wall-clock only', () => {
  const s = createSession(T0);
  assert.equal(remainingMs(s, T0), 6_300_000);
  assert.equal(remainingMs(s, T0 + 60_000), 6_240_000);
  assert.equal(remainingMs(s, T0 + 6_300_000), 0);
  assert.equal(remainingMs(s, T0 + 9_999_999), 0);
  assert.equal(isExpired(s, T0 + 6_299_999), false);
  assert.equal(isExpired(s, T0 + 6_300_000), true);
});

test('clock formatting', () => {
  assert.equal(formatClock(6_300_000), '1:45:00');
  assert.equal(formatClock(61_000), '01:01');
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(-5), '00:00');
  assert.equal(formatClock(1), '00:01');
});

test('a refresh (new store over the same storage) does not reset the clock', () => {
  const st = mem();
  const a = createStore(st); createMockController(a, MOCK).start(T0);
  const b = createStore(st);
  assert.equal(b.state.mock.session.startedAt, T0);
  assert.equal(remainingMs(b.state.mock.session, T0 + 10 * 60_000), 95 * 60_000);
});

test('a second active mock cannot be created accidentally', () => {
  const store = createStore(mem()); const ctl = createMockController(store, MOCK);
  assert.equal(ctl.start(T0).ok, true);
  const second = ctl.start(T0 + 5000);
  assert.equal(second.ok, false);
  assert.equal(store.state.mock.session.startedAt, T0);
  assert.equal(hasActiveSession(store.state.mock.session), true);
});

test('time passing while the tab is hidden or app closed still counts (no pause state exists)', () => {
  const s = createSession(T0);
  // "closed" for 100 minutes then reopened
  assert.equal(remainingMs(s, T0 + 100 * 60_000), 5 * 60_000);
  assert.equal(sessionStatus(s, T0 + 100 * 60_000), 'running');
});

test('expired session is auto-submitted and locked on next load, with deadline as submit time', () => {
  const store = createStore(mem()); const ctl = createMockController(store, MOCK);
  ctl.start(T0); ctl.setAnswer('mock-a1', ['a']);
  assert.equal(sessionStatus(store.state.mock.session, T0 + 200 * 60_000), 'expired');
  const res = ctl.resolveOnLoad(T0 + 200 * 60_000);
  assert.ok(res && res.auto);
  assert.equal(res.submittedAt, T0 + MOCK_DURATION_MS, 'time used is capped at the deadline');
  assert.equal(res.durationMs, MOCK_DURATION_MS);
  assert.equal(store.state.mock.session, null);
  assert.equal(store.state.mock.results.length, 1);
  assert.equal(ctl.submit(T0 + 300 * 60_000), null, 'cannot submit twice');
  assert.equal(ctl.resolveOnLoad(T0 + 300 * 60_000), null);
  assert.equal(ctl.setAnswer('mock-a1', ['b']), false, 'locked after submission');
});

test('a running session is not auto-submitted on load', () => {
  const store = createStore(mem()); const ctl = createMockController(store, MOCK);
  ctl.start(T0);
  assert.equal(ctl.resolveOnLoad(T0 + 60_000), null);
  assert.ok(store.state.mock.session);
});

test('early submit records the real elapsed time', () => {
  const store = createStore(mem()); const ctl = createMockController(store, MOCK);
  ctl.start(T0);
  const r = ctl.submit(T0 + 30 * 60_000, false);
  assert.equal(r.durationMs, 30 * 60_000);
  assert.equal(r.auto, false);
  assert.equal(elapsedMs({ startedAt: T0, deadlineAt: T0 + 5, submittedAt: null }, T0 + 99), 5);
  assert.equal(submissionTime({ deadlineAt: 100 }, 500, true), 100);
});

test('flags and answers autosave to storage immediately', () => {
  const st = mem(); const store = createStore(st); const ctl = createMockController(store, MOCK);
  ctl.start(T0); ctl.setAnswer('mock-a1', ['a']); ctl.toggleFlag('mock-a2');
  const again = createStore(st);
  assert.deepEqual(again.state.mock.session.answers['mock-a1'], ['a']);
  assert.equal(again.state.mock.session.flags['mock-a2'], true);
  ctl.toggleFlag('mock-a2');
  assert.equal(createStore(st).state.mock.session.flags['mock-a2'], undefined);
});

test('mock scoring: weights sum to 100, empty mock scores 0, perfect MCQs earn 24', () => {
  assert.equal(Object.values(SECTION_WEIGHTS).reduce((a, b) => a + b, 0), 100);
  const empty = scoreMock(MOCK, {});
  assert.equal(empty.total, 0);
  assert.equal(empty.max, 100);
  const answers = {};
  MOCK.sections[0].questions.forEach((q) => { answers[q.id] = q.options.filter((o) => o.correct).map((o) => o.id); });
  const r = scoreMock(MOCK, answers);
  assert.equal(r.sections[0].earned, 24);
  assert.equal(r.total, 24);
  assert.equal(r.sections[1].unanswered.length, 1);
});

test('mock scoring with the reference answers gives a full 100 (spoken needs self-review)', () => {
  const answers = {}; const review = {};
  MOCK.sections.forEach((s) => s.questions.forEach((q) => {
    if (q.kind === 'mcq') answers[q.id] = q.options.filter((o) => o.correct).map((o) => o.id);
    else if (q.kind === 'rubric') answers[q.id] = { parts: Object.fromEntries(q.parts.map((p) => [p.id, p.reference.text])) };
    else if (q.kind === 'spoken') { answers[q.id] = { transcript: q.modelAnswer }; review[q.id] = Object.fromEntries(q.selfReview.map((c) => [c.id, true])); }
  }));
  const r = scoreMock(MOCK, answers, review);
  assert.equal(r.total, 100, JSON.stringify(r.sections.map((s) => [s.id, s.earned, s.max])));
});

test('integrity log counts tab switches and pastes, is kept in the result and never changes the score', () => {
  const store = createStore(mem()); const ctl = createMockController(store, MOCK);
  ctl.start(T0);
  assert.equal(ctl.noteEvent('tabSwitches'), true);
  ctl.noteEvent('tabSwitches'); ctl.noteEvent('pastes');
  assert.equal(ctl.noteEvent('bogus'), false);
  const res = ctl.submit(T0 + 1000);
  assert.deepEqual(res.integrity, { tabSwitches: 2, pastes: 1 });
  assert.equal(res.scored.total, 0);
  assert.equal(ctl.noteEvent('pastes'), false, 'nothing recorded after submission');
});
