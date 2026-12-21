import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORAGE_KEY, defaultState, normalizeState } from '../src/js/store.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), raw: m }; };

test('progress persists across store instances (module, attempt, hints, bookmarks, notes, prefs)', () => {
  const st = mem(); const a = createStore(st);
  a.markUnderstood('bash', 4);
  a.useHint('bash-2', 2); a.useHint('bash-2', 2); a.useHint('bash-2', 2);
  a.recordAttempt('bash-2', { at: 1, answer: { parts: { script: 'x' } }, ratio: 0.5, hints: a.hintsUsed('bash-2'), final: 0.3 });
  a.toggleBookmark('bash-2'); a.setNote('q:bash-2', 'remember getopts'); a.setPref('theme', 'light'); a.saveDraft('sql-2', { parts: { sql: 'SELECT' } });
  const b = createStore(st);
  assert.equal(b.moduleDone('bash'), true);
  assert.equal(b.state.modules.bash.confidence, 4);
  assert.equal(b.lastAttempt('bash-2').hints, 2, 'hint count is capped at the number of hints');
  assert.equal(b.state.hints['bash-2'], undefined, 'hints reset after an attempt is recorded');
  assert.equal(b.state.bookmarks['bash-2'], true);
  assert.equal(b.state.notes['q:bash-2'].text, 'remember getopts');
  assert.equal(b.state.prefs.theme, 'light');
  assert.deepEqual(b.state.drafts['sql-2'], { parts: { sql: 'SELECT' } });
});

test('export then import round-trips the full state', () => {
  const a = createStore(mem()); a.markUnderstood('infra', 5); a.recordAttempt('infra-1', { at: 5, answer: ['b'], ratio: 1, hints: 0, final: 1 });
  const json = a.exportJSON();
  const b = createStore(mem());
  assert.deepEqual(b.importJSON(json), { ok: true });
  assert.deepEqual(b.state, a.state);
});

test('import rejects invalid files without touching existing progress', () => {
  const s = createStore(mem()); s.markUnderstood('sql', 3);
  assert.equal(s.importJSON('not json').ok, false);
  assert.equal(s.importJSON('{"app":"other","data":{}}').ok, false);
  assert.equal(s.importJSON('null').ok, false);
  assert.equal(s.moduleDone('sql'), true);
});

test('import tolerates partial or malicious shapes', () => {
  const s = createStore(mem());
  const r = s.importJSON(JSON.stringify({ app: 'exercise-prep-lab', data: { modules: [], attempts: { x: 'bad' }, mock: { session: { deadlineAt: 'nope' }, results: 'no' }, prefs: null } }));
  assert.equal(r.ok, true);
  assert.deepEqual(s.state.modules, {});
  assert.equal(s.state.attempts.x, undefined);
  assert.equal(s.state.mock.session, null);
  assert.deepEqual(s.state.mock.results, []);
  assert.equal(s.state.prefs.theme, 'auto');
});

test('reset clears everything and persists the clean state', () => {
  const st = mem(); const s = createStore(st); s.markUnderstood('k8s', 3); s.reset();
  assert.deepEqual(createStore(st).state, defaultState());
});

test('corrupt stored data falls back to defaults instead of crashing', () => {
  const st = mem(); st.setItem(STORAGE_KEY, '{broken');
  assert.deepEqual(createStore(st).state, defaultState());
  assert.deepEqual(normalizeState('junk'), defaultState());
});

test('storage failures (quota/private mode) are reported, not thrown', () => {
  const bad = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem() {} };
  const s = createStore(bad);
  assert.doesNotThrow(() => s.markUnderstood('infra', 3));
  assert.equal(s.persistent, false);
  assert.equal(s.moduleDone('infra'), true, 'in-memory state still works');
});

test('listeners fire on update and not on silent draft saves', () => {
  const s = createStore(mem()); let n = 0; s.subscribe(() => n++);
  s.saveDraft('q', 1); assert.equal(n, 0);
  s.toggleBookmark('q'); assert.equal(n, 1);
});
