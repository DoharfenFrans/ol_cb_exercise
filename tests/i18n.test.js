import test from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, MOCK, LESSON_INDEX, NEWBIE } from '../src/js/content/index.js';
import { ID } from '../src/js/content/id/index.js';
import { composeMd, extractFences, markerCount, localLesson, localModule, localNewbie, localCommand } from '../src/js/i18n.js';
import { COMMANDS } from '../src/js/content/commands.js';
import { renderMarkdown } from '../src/js/md.js';
import { buildGlossary } from '../src/js/views/glossary.js';
import { createStore, defaultState } from '../src/js/store.js';
import { installDom, mkEl } from './dom-shim.js';

test('code blocks are always taken from the English lesson, never retyped in Indonesian', () => {
  const en = 'Intro\n\n```bash\necho "$x"\n```\n\ntext\n\n```sql\nSELECT 1;\n```\n';
  assert.equal(extractFences(en).length, 2);
  const id = composeMd('Pengantar\n\n{{code}}\n\nteks\n\n{{code}}\n', en);
  assert.ok(id.includes('echo "$x"') && id.includes('SELECT 1;'));
  assert.ok(id.indexOf('echo') < id.indexOf('SELECT'), 'order preserved');
  for (const [lid, { lesson }] of Object.entries(LESSON_INDEX)) {
    const t = localLesson(lesson, 'id');
    assert.ok(t.translated, `${lid} translated`);
    assert.equal(extractFences(t.md).length, extractFences(lesson.md).length, `${lid}: code block count`);
    assert.deepEqual(extractFences(t.md), extractFences(lesson.md), `${lid}: code blocks identical to English`);
    assert.ok(!t.md.includes('{{code}}'), `${lid}: unreplaced marker`);
    assert.equal(markerCount(ID.lessons[lid].md), extractFences(lesson.md).length);
  }
});

test('English stays the default and unknown content falls back to English', () => {
  const lesson = MODULES[0].lessons[0];
  assert.equal(localLesson(lesson, 'en').md, lesson.md);
  assert.equal(localLesson({ id: 'nope', title: 'T', md: 'M' }, 'id').md, 'M');
  assert.equal(localNewbie(NEWBIE['infra.resources'], 'infra.resources', 'en'), NEWBIE['infra.resources']);
  assert.equal(createStore({ getItem: () => null, setItem() {} }).state.prefs.lang, 'en');
  assert.equal(defaultState().prefs.lang, 'en');
});

test('Indonesian lessons are real rewrites, not copies: different text, similar depth', () => {
  for (const [lid, { lesson }] of Object.entries(LESSON_INDEX)) {
    const t = localLesson(lesson, 'id');
    assert.notEqual(t.md.replace(/\s+/g, ' '), lesson.md.replace(/\s+/g, ' '), `${lid} is identical to English`);
    assert.ok(t.md.length > lesson.md.length * 0.5, `${lid} is much shorter than English (${t.md.length} vs ${lesson.md.length})`);
    assert.ok(/\b(yang|dan|untuk|dengan|atau|kalau|tidak)\b/.test(t.md), `${lid} does not look Indonesian`);
  }
});

test('modules keep the same number of objectives, checklist steps and command explanations', () => {
  for (const m of MODULES) {
    const t = localModule(m, 'id');
    assert.ok(t.translated);
    assert.equal(t.objectives.length, m.objectives.length, m.id);
    assert.equal(t.checklist.steps.length, m.checklist.steps.length, m.id);
    assert.equal(t.commands.length, m.commands.length, m.id);
    t.commands.forEach((c, i) => assert.equal(c.cmd, m.commands[i].cmd, `${m.id}: command text must not change`));
  }
});

test('questions, challenges and the mock are never translated (they stay English)', () => {
  const source = JSON.stringify([MODULES.flatMap((m) => m.challenges), MOCK]);
  assert.ok(!/\b(Pilih|Jelaskan|Tulis jawaban|yang benar)\b/.test(source), 'challenge text must stay English');
  assert.ok(!('challenges' in ID.modules.bash), 'no challenge translations exist');
  for (const q of MODULES.flatMap((m) => m.challenges)) assert.ok(!ID.lessons[q.id] && !ID.newbie[q.id]);
});

test('terms keep their English names; only the explanations are Indonesian', () => {
  for (const [lid, en] of Object.entries(NEWBIE)) {
    const id = ID.newbie[lid];
    assert.deepEqual(id.terms.map((t) => t[0]), en.terms.map((t) => t[0]), lid);
    id.terms.forEach((t, i) => assert.notEqual(t[1], en.terms[i][1], `${lid}/${t[0]} explanation untranslated`));
  }
});

test('Indonesian tables render correctly (escaped pipes inside code)', () => {
  const html = renderMarkdown('| A | B |\n|---|---|\n| `x \\| y` | z |');
  assert.ok(html.includes('<code>x | y</code>'));
  assert.equal((html.match(/<td>/g) || []).length, 2);
});

test('glossary and command dictionary follow the language', () => {
  const en = buildGlossary('en'); const id = buildGlossary('id');
  assert.equal(en.length, id.length);
  assert.deepEqual(en.map((e) => e.term).sort(), id.map((e) => e.term).sort());
  assert.notEqual(en.find((e) => e.term === 'Inode').meaning, id.find((e) => e.term === 'Inode').meaning);
  const c = COMMANDS.find((x) => x.name === 'grep');
  const t = localCommand(c, 'id');
  assert.notEqual(t.summary, c.summary);
  assert.deepEqual(t.options, c.options, 'option text stays English');
  assert.deepEqual(t.examples, c.examples, 'examples never change');
});

test('language toggle switches the lesson text, keeps challenges English, and persists', async () => {
  const env = installDom();
  for (const id of ['app', 'nav', 'menu', 'mockbadge', 'themebtn', 'menubtn', 'langbtn']) { const e = mkEl(id.endsWith('btn') ? 'button' : 'div', { id }); env.byId[id] = e; env.body.appendChild(e); }
  await import('../src/js/app.js');
  const { store } = window.__exercise; const app = env.byId.app;
  const go = (h) => { location.hash = h; window.listeners.hashchange.forEach((f) => f()); };
  go('#/module/infra');
  assert.ok(app.allText.includes('Learning objectives') && app.allText.includes('Resource saturation'));
  env.byId.langbtn.click();
  assert.equal(store.state.prefs.lang, 'id');
  const t = app.allText;
  assert.ok(t.includes('Tujuan belajar') && t.includes('Saturasi resource'), 'lesson is Indonesian');
  assert.ok(t.includes('Load average of 12 on 4 cores'), 'challenge title is still English');
  assert.ok(!t.includes('Resource saturation: CPU'), 'English lesson title is gone');
  go('#/commands');
  assert.ok(app.allText.includes('Opsi / sintaks'));
  go('#/glossary');
  assert.ok(app.allText.includes('Glosarium'));
  go('#/mock');
  assert.ok(app.allText.includes('Final Mock Assessment'), 'mock page stays English');
  env.byId.langbtn.click();
  assert.equal(store.state.prefs.lang, 'en');
  go('#/module/infra');
  assert.ok(app.allText.includes('Learning objectives'));
});
