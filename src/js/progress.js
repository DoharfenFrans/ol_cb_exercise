// Pure progress/analytics helpers over the persisted state.
import { MODULES, ALL_QUESTIONS, KEY_MODULES, PLAN, QUESTION_BY_ID } from './content/index.js';
import { applyHints } from './scoring.js';

export function isIncorrectAttempt(q, attempt) {
  if (!attempt) return false;
  const threshold = q.kind === 'rubric' || q.kind === 'spoken' ? 0.7 : 0.999;
  return attempt.ratio < threshold;
}

export function lastAttempt(state, qid) {
  const a = state.attempts[qid];
  return a && a.length ? a[a.length - 1] : null;
}

export function bestFinal(state, qid) {
  const a = state.attempts[qid] || [];
  return a.reduce((m, x) => Math.max(m, x.final), 0);
}

export function questionStatus(state, q) {
  const a = lastAttempt(state, q.id);
  if (!a) return state.revealed[q.id] ? 'revealed' : 'new';
  return isIncorrectAttempt(q, a) ? 'retry' : 'done';
}

export function moduleStats(state, mod) {
  const qs = mod.challenges;
  const attempted = qs.filter((q) => lastAttempt(state, q.id));
  const done = qs.filter((q) => questionStatus(state, q) === 'done');
  const avg = attempted.length ? attempted.reduce((s, q) => s + lastAttempt(state, q.id).final, 0) / attempted.length : null;
  const m = state.modules[mod.id] || {};
  return { total: qs.length, attempted: attempted.length, done: done.length, avg, understood: !!m.done, revisit: !!m.revisit, confidence: m.confidence || 0 };
}

/** Overall progress: half modules understood, half challenges done. */
export function overallProgress(state) {
  const mods = MODULES.map((m) => moduleStats(state, m));
  const modPct = mods.filter((m) => m.understood).length / MODULES.length;
  const totalQ = mods.reduce((s, m) => s + m.total, 0);
  const doneQ = mods.reduce((s, m) => s + m.done, 0);
  const qPct = totalQ ? doneQ / totalQ : 0;
  return { modules: modPct, challenges: qPct, overall: (modPct + qPct) / 2, doneQ, totalQ, doneModules: mods.filter((m) => m.understood).length };
}

/** Weak areas: modules or topics with low average score or needing revisit. */
export function weakAreas(state) {
  const out = [];
  for (const mod of MODULES) {
    const st = moduleStats(state, mod);
    const reasons = [];
    if (st.revisit) reasons.push('marked revisit');
    if (st.avg !== null && st.avg < 0.7) reasons.push(`average ${Math.round(st.avg * 100)}%`);
    if (st.confidence && st.confidence <= 2) reasons.push(`low confidence (${st.confidence}/5)`);
    const wrong = mod.challenges.filter((q) => isIncorrectAttempt(q, lastAttempt(state, q.id)));
    if (wrong.length) reasons.push(`${wrong.length} to retry`);
    if (reasons.length) out.push({ module: mod, reasons, wrong });
  }
  return out;
}

export function recentScores(state, limit = 8) {
  const rows = [];
  for (const [qid, list] of Object.entries(state.attempts)) {
    const q = QUESTION_BY_ID[qid];
    if (!q) continue;
    list.forEach((a) => rows.push({ at: a.at, qid, title: q.title, module: q.module, final: a.final, hints: a.hints }));
  }
  return rows.sort((a, b) => b.at - a.at).slice(0, limit);
}

export function keyModulesStatus(state) {
  const missing = KEY_MODULES.filter((id) => !(state.modules[id] && state.modules[id].done));
  return { missing, complete: missing.length === 0 };
}

export function planBlockDone(state, block) {
  if (state.checklist[block.id]) return true;
  return !!(block.module && state.modules[block.module] && state.modules[block.module].done);
}

export function planProgress(state, day) {
  const d = PLAN.find((p) => p.day === day);
  const done = d.blocks.filter((b) => planBlockDone(state, b)).length;
  const minutes = d.blocks.reduce((s, b) => s + b.minutes, 0);
  const doneMinutes = d.blocks.filter((b) => planBlockDone(state, b)).reduce((s, b) => s + b.minutes, 0);
  return { done, total: d.blocks.length, minutes, doneMinutes };
}

/** First module (in plan order) not yet understood; used by "continue learning". */
export function nextModule(state) {
  for (const d of PLAN) for (const b of d.blocks) if (b.module && !(state.modules[b.module] && state.modules[b.module].done)) return MODULES.find((m) => m.id === b.module);
  return null;
}

export function studyTotals(state) {
  const today = new Date().toISOString().slice(0, 10);
  const total = Object.values(state.studyTime).reduce((a, b) => a + b, 0);
  return { today: state.studyTime[today] || 0, total };
}

/** Filter helper shared by the practice arena. */
export function filterQuestions(state, f) {
  return ALL_QUESTIONS.filter((q) => {
    if (f.modules && f.modules.length && !f.modules.includes(q.module)) return false;
    if (f.levels && f.levels.length && !f.levels.includes(q.level)) return false;
    if (f.kinds && f.kinds.length && !f.kinds.includes(q.kind)) return false;
    if (f.status === 'new' && lastAttempt(state, q.id)) return false;
    if (f.status === 'incorrect' && !isIncorrectAttempt(q, lastAttempt(state, q.id))) return false;
    if (f.status === 'done' && questionStatus(state, q) !== 'done') return false;
    if (f.status === 'bookmarked' && !state.bookmarks[q.id]) return false;
    if (f.search) {
      const t = `${q.title} ${q.topic} ${q.module}`.toLowerCase();
      if (!t.includes(f.search.toLowerCase())) return false;
    }
    return true;
  });
}

/** Sections of the mock → modules to study when weak. */
export const SECTION_MODULES = { A: ['infra', 'sql'], B: ['bash'], C: ['sql'], D: ['k8s'], E: ['incident', 'comms'], F: ['spoken'] };

export function attemptSummary(q, attempt) {
  const h = applyHints(attempt.ratio, attempt.hints);
  return { q, ...h };
}
