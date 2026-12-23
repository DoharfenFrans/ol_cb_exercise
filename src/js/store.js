// Progress persistence in localStorage (storage is injectable for tests).
export const STORAGE_KEY = 'exercise.progress.v1';
export const SCHEMA_VERSION = 1;

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    prefs: { theme: 'auto', lang: 'en', showEstimates: true },
    modules: {},      // id -> { done:boolean, confidence:1..5, revisit:boolean, doneAt }
    attempts: {},     // questionId -> [{ at, answer, ratio, hints, final }]
    hints: {},        // questionId -> number of hints revealed (current try)
    drafts: {},       // questionId -> unsaved answer
    bookmarks: {},    // questionId|lessonId -> true
    revealed: {},     // questionId -> true (study-mode answer key opened)
    notes: {},        // key -> { text, updatedAt }
    checklist: {},    // planItemId -> true
    studyTime: {},    // 'YYYY-MM-DD' -> seconds of active study
    mock: { session: null, results: [] },
  };
}

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

/** Merge unknown input onto defaults so old/partial/foreign data never crashes the app. */
export function normalizeState(raw) {
  const d = defaultState();
  if (!raw || typeof raw !== 'object') return d;
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const out = { ...d };
  out.prefs = { ...d.prefs, ...obj(raw.prefs) };
  for (const k of ['modules', 'attempts', 'hints', 'drafts', 'bookmarks', 'revealed', 'notes', 'checklist', 'studyTime']) out[k] = obj(raw[k]);
  for (const [k, v] of Object.entries(out.attempts)) if (!Array.isArray(v)) delete out.attempts[k];
  const mock = obj(raw.mock);
  out.mock = {
    session: mock.session && typeof mock.session === 'object' && Number.isFinite(mock.session.deadlineAt) ? mock.session : null,
    results: Array.isArray(mock.results) ? mock.results : [],
  };
  return out;
}

export function createStore(storage) {
  let st = storage;
  if (!st) {
    try { st = globalThis.localStorage; st.getItem('x'); } catch { st = memoryStorage(); }
  }
  let state;
  let persistent = true;
  const listeners = new Set();

  function load() {
    try {
      const txt = st.getItem(STORAGE_KEY);
      state = txt ? normalizeState(JSON.parse(txt)) : defaultState();
    } catch { state = defaultState(); }
  }
  function save() {
    try { st.setItem(STORAGE_KEY, JSON.stringify(state)); persistent = true; } catch { persistent = false; }
  }
  load();

  const api = {
    get state() { return state; },
    get persistent() { return persistent; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Mutate then persist. `silent` skips listener notification (used for typing drafts). */
    update(fn, silent = false) { fn(state); save(); if (!silent) listeners.forEach((l) => l(state)); },
    reload() { load(); listeners.forEach((l) => l(state)); },

    setModule(id, patch) { api.update((s) => { s.modules[id] = { ...(s.modules[id] || {}), ...patch }; }); },
    moduleDone(id) { return !!(state.modules[id] && state.modules[id].done); },
    markUnderstood(id, confidence) { api.setModule(id, { done: true, confidence, revisit: false, doneAt: Date.now() }); },
    markRevisit(id) { api.setModule(id, { done: false, revisit: true }); },

    saveDraft(qid, answer) { api.update((s) => { s.drafts[qid] = answer; }, true); },
    clearDraft(qid) { api.update((s) => { delete s.drafts[qid]; }, true); },
    useHint(qid, max) { api.update((s) => { s.hints[qid] = Math.min(max, (s.hints[qid] || 0) + 1); }); },
    hintsUsed(qid) { return state.hints[qid] || 0; },
    recordAttempt(qid, attempt) {
      api.update((s) => { (s.attempts[qid] = s.attempts[qid] || []).push(attempt); delete s.hints[qid]; });
    },
    lastAttempt(qid) { const a = state.attempts[qid]; return a && a.length ? a[a.length - 1] : null; },
    reveal(qid) { api.update((s) => { s.revealed[qid] = true; }); },
    toggleBookmark(key) { api.update((s) => { if (s.bookmarks[key]) delete s.bookmarks[key]; else s.bookmarks[key] = true; }); },
    setNote(key, text) { api.update((s) => { if (text.trim()) s.notes[key] = { text, updatedAt: Date.now() }; else delete s.notes[key]; }, true); },
    setPref(k, v) { api.update((s) => { s.prefs[k] = v; }); },
    toggleChecklist(id) { api.update((s) => { if (s.checklist[id]) delete s.checklist[id]; else s.checklist[id] = true; }); },
    addStudyTime(seconds, day = new Date().toISOString().slice(0, 10)) {
      api.update((s) => { s.studyTime[day] = (s.studyTime[day] || 0) + seconds; }, true);
    },

    exportJSON() {
      return JSON.stringify({ app: 'exercise-prep-lab', exportedAt: new Date().toISOString(), data: state }, null, 2);
    },
    /** Returns {ok, error?}. Validates shape before replacing anything. */
    importJSON(text) {
      let parsed;
      try { parsed = JSON.parse(text); } catch { return { ok: false, error: 'File is not valid JSON.' }; }
      if (!parsed || parsed.app !== 'exercise-prep-lab' || !parsed.data || typeof parsed.data !== 'object') {
        return { ok: false, error: 'Not an Exercise progress export.' };
      }
      state = normalizeState(parsed.data);
      save();
      listeners.forEach((l) => l(state));
      return { ok: true };
    },
    reset() { state = defaultState(); save(); listeners.forEach((l) => l(state)); },
  };
  return api;
}
