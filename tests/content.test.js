import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { MODULES, MOCK, PLAN } from '../src/js/content/index.js';
import { renderMarkdown } from '../src/js/md.js';
import { highlight } from '../src/js/highlight.js';
import { moduleStats, overallProgress, keyModulesStatus, weakAreas, filterQuestions } from '../src/js/progress.js';
import { defaultState } from '../src/js/store.js';
import { COMMANDS } from '../src/js/content/commands.js';
import { matchCommand } from '../src/js/views/commands.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('content validation script passes (schema, structure and curriculum requirements)', () => {
  const r = spawnSync(process.execPath, ['scripts/validate.js'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('mock structure: 12 MCQ (>=4 multi), 1 bash, 1 SQL, 1 k8s, 3 written, 1 spoken', () => {
  const [A, B, C, D, E, F] = MOCK.sections;
  assert.equal(A.questions.length, 12);
  assert.ok(A.questions.filter((q) => q.multi).length >= 4);
  assert.deepEqual([B, C, D].map((s) => s.questions.length), [1, 1, 1]);
  assert.equal(E.questions.length, 3);
  assert.equal(F.questions[0].kind, 'spoken');
  assert.equal(MOCK.sections.length, 6);
});

test('plan has the 6 + 7 blocks and durations from the brief', () => {
  assert.deepEqual(PLAN[0].blocks.map((b) => b.minutes), [60, 45, 100, 90, 45, 30]);
  assert.deepEqual(PLAN[1].blocks.map((b) => b.minutes), [100, 75, 45, 30, 45, 105, 30]);
});

test('markdown renderer escapes HTML and only allows http(s) links', () => {
  const html = renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1)) [ok](https://example.com) `<b>`');
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('href="javascript'));
  assert.ok(html.includes('href="https://example.com" target="_blank" rel="noopener noreferrer"'));
  assert.ok(html.includes('<code>&lt;b&gt;</code>'));
});

test('markdown renderer: fences with copy button, tables, lists', () => {
  const html = renderMarkdown('# T\n\n```bash\necho "$x"\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- one\n- two\n\n1. first\n2. second');
  assert.ok(html.includes('data-copy'));
  assert.ok(html.includes('<table>') && html.includes('<ul>') && html.includes('<ol>'));
});

test('highlighter escapes code and marks tokens', () => {
  const out = highlight('echo "<a>" # c', 'bash');
  assert.ok(out.includes('&lt;a&gt;') && out.includes('tok-s') && out.includes('tok-c'));
  assert.equal(highlight('<x>', 'unknown'), '&lt;x&gt;');
});

test('progress helpers: fresh state has nothing weak, all key modules missing', () => {
  const s = defaultState();
  assert.equal(overallProgress(s).overall, 0);
  assert.equal(keyModulesStatus(s).missing.length, 8);
  assert.equal(weakAreas(s).length, 0);
  assert.equal(filterQuestions(s, { status: 'incorrect' }).length, 0);
  s.modules.infra = { done: true };
  assert.equal(moduleStats(s, MODULES[0]).understood, true);
  s.attempts['infra-1'] = [{ at: 1, answer: ['a'], ratio: 0, hints: 0, final: 0 }];
  assert.equal(filterQuestions(s, { status: 'incorrect' }).length, 1);
  assert.equal(weakAreas(s)[0].module.id, 'infra');
});

test('command dictionary: every entry explains its options, destructive ones carry a warning', () => {
  assert.ok(COMMANDS.length >= 50);
  for (const c of COMMANDS) {
    assert.ok(c.options.length >= 2, c.name);
    assert.ok(c.options.every(([o, d]) => o && d), c.name);
    if (c.safety === 'destructive') assert.ok(c.tip, `${c.name} needs a tip`);
  }
});

test('command dictionary search matches names, options and purposes, all terms required', () => {
  const find = (q) => COMMANDS.filter((c) => matchCommand(c, q)).map((c) => c.name);
  assert.ok(find('previous').includes('kubectl logs'));
  assert.ok(find('inode').some((n) => n === 'df'));
  assert.ok(find('grep -c').includes('grep') || find('count lines').includes('grep'));
  assert.ok(find('blocking').includes('sys.dm_exec_requests'));
  assert.deepEqual(find('zzzz-no-such-thing'), []);
  assert.equal(find('').length, COMMANDS.length);
});

test('plain-language layer: every lesson has a friendly intro and terms, and keeps its full technical notes', async () => {
  const { NEWBIE, LESSON_INDEX } = await import('../src/js/content/index.js');
  for (const [id, { lesson }] of Object.entries(LESSON_INDEX)) {
    assert.ok(NEWBIE[id], `${id} needs a plain-language layer`);
    assert.ok(NEWBIE[id].plain.length > 250 && NEWBIE[id].terms.length >= 4, id);
    assert.ok(lesson.md.length > 400, `${id}: technical notes must stay in full`);
  }
});

test('glossary merges terms from all lessons, sorted, and each term links to a lesson', async () => {
  const { buildGlossary } = await import('../src/js/views/glossary.js');
  const g = buildGlossary();
  assert.ok(g.length > 120);
  assert.ok(g.every((e) => e.meaning && e.lessons.length >= 1));
  const names = g.map((e) => e.term.toLowerCase());
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
  for (const t of ['inode', 'connection leak', 'readiness', 'blast radius', 'idempotent', 'sargable']) assert.ok(names.some((n) => n.includes(t)), `glossary missing ${t}`);
});

test('answer templates: complete rows, every issue grouped, links resolve, search works', async () => {
  const t = await import('../src/js/content/templates.js');
  const { matchIssue } = await import('../src/js/views/templates.js');
  const { QUESTION_BY_ID } = await import('../src/js/content/index.js');
  assert.ok(t.ISSUES.length >= 45);
  const grouped = new Set(t.LOOKALIKES.flatMap((l) => l.issues));
  for (const i of t.ISSUES) {
    for (const f of ['issue', 'evidence', 'means', 'check', 'action', 'dont', 'idn']) assert.ok(i[f] && i[f].trim(), `${i.id}.${f}`);
    assert.ok(i.terms.length >= 3, i.id);
    assert.ok(QUESTION_BY_ID[i.practice], `${i.id} practice link`);
    assert.ok(grouped.has(i.id), `${i.id} is in no look-alike group`);
  }
  for (const [topic] of t.TOPICS) assert.ok(t.ISSUES.filter((i) => i.topic === topic).length >= 4, topic);
  const find = (q) => t.ISSUES.filter((i) => matchIssue(i, q)).map((i) => i.id);
  assert.ok(find('oomkilled').includes('k8s-oom'));
  assert.ok(find('inode').includes('inode'));
  assert.ok(find('pool').includes('sql-pool'));
  assert.deepEqual(find('zzzz-nothing'), []);
});

test('answer templates: sample answers do not reuse the mock exam facts', async () => {
  const t = await import('../src/js/content/templates.js');
  const texts = [...t.EXAMPLES.map((e) => e.text), ...t.MESSAGES.map((m) => m.text)].join('\n');
  for (const leak of ['11:40 UTC', '15:10 UTC', 'inventory-api', '09:20 UTC']) assert.ok(!texts.includes(leak), leak);
});
