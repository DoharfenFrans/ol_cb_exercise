// Mock assessment orchestration: start/resume/submit/score. Storage-agnostic via store API.
import { gradeQuestion, isAnswered, interpretScore } from './scoring.js';
import { createSession, hasActiveSession, sessionStatus, submissionTime, elapsedMs } from './timer.js';

export const SECTION_WEIGHTS = { A: 24, B: 18, C: 18, D: 18, E: 18, F: 4 };

export function sectionOf(mock, qid) {
  return mock.sections.find((s) => s.questions.some((q) => q.id === qid));
}

export function allMockQuestions(mock) {
  return mock.sections.flatMap((s) => s.questions);
}

/** Points available per question: section weight split evenly over its questions. */
export function pointsFor(mock, section) {
  return SECTION_WEIGHTS[section.id] / section.questions.length;
}

export function scoreMock(mock, answers, selfReview = {}) {
  const sections = mock.sections.map((sec) => {
    const per = pointsFor(mock, sec);
    const items = sec.questions.map((q) => {
      let ans = answers[q.id];
      if (q.kind === 'spoken') ans = { ...(ans || {}), checks: (selfReview[q.id]) || (ans && ans.checks) || {} };
      const detail = gradeQuestion(q, ans);
      return { id: q.id, kind: q.kind, max: per, earned: Math.round(detail.ratio * per * 100) / 100, detail, answered: isAnswered(q, answers[q.id]) };
    });
    const earned = items.reduce((a, i) => a + i.earned, 0);
    return { id: sec.id, title: sec.title, max: SECTION_WEIGHTS[sec.id], earned: Math.round(earned * 100) / 100, items, unanswered: items.filter((i) => !i.answered).map((i) => i.id) };
  });
  const total = Math.round(sections.reduce((a, s) => a + s.earned, 0) * 10) / 10;
  const max = sections.reduce((a, s) => a + s.max, 0);
  return { sections, total, max, interpretation: interpretScore(total) };
}

export function createMockController(store, mock) {
  const api = {
    get session() { return store.state.mock.session; },
    canStart() { return !hasActiveSession(api.session); },
    start(now = Date.now()) {
      if (!api.canStart()) return { ok: false, error: 'A mock is already in progress.' };
      store.update((s) => { s.mock.session = createSession(now); });
      return { ok: true };
    },
    setAnswer(qid, answer) {
      const s = api.session;
      if (!s || s.submittedAt != null) return false;
      store.update((st) => { st.mock.session.answers[qid] = answer; }, true);
      return true;
    },
    /** Practice-only log of behaviour the real platform records (tab changes, pasting). Never affects the score. */
    noteEvent(kind) {
      const s = api.session;
      if (!s || s.submittedAt != null || !['tabSwitches', 'pastes'].includes(kind)) return false;
      store.update((st) => { const i = (st.mock.session.integrity = st.mock.session.integrity || { tabSwitches: 0, pastes: 0 }); i[kind] = (i[kind] || 0) + 1; }, true);
      return true;
    },
    toggleFlag(qid) {
      const s = api.session;
      if (!s || s.submittedAt != null) return false;
      store.update((st) => { const f = st.mock.session.flags; if (f[qid]) delete f[qid]; else f[qid] = true; });
      return true;
    },
    /** Lock + score. Idempotent: a session already submitted is not scored twice. */
    submit(now = Date.now(), auto = false) {
      const s = api.session;
      if (!s || s.submittedAt != null) return null;
      const at = submissionTime(s, now, auto);
      const scored = scoreMock(mock, s.answers, {});
      const result = {
        id: s.id, startedAt: s.startedAt, submittedAt: at, auto, durationMs: elapsedMs({ ...s, submittedAt: at }, at),
        answers: s.answers, flags: s.flags, selfReview: {}, integrity: s.integrity || { tabSwitches: 0, pastes: 0 }, scored,
      };
      store.update((st) => { st.mock.results.unshift(result); st.mock.session = null; });
      return result;
    },
    /** On load: if past the deadline, auto-submit and lock. Returns the result if one was created. */
    resolveOnLoad(now = Date.now()) {
      if (sessionStatus(api.session, now) === 'expired') return api.submit(now, true);
      return null;
    },
    /** Self-review of spoken answer after submission (checks only affect the spoken part). */
    setSelfReview(resultId, qid, checks) {
      store.update((st) => {
        const r = st.mock.results.find((x) => x.id === resultId);
        if (!r) return;
        r.selfReview[qid] = checks;
        r.scored = scoreMock(mock, r.answers, r.selfReview);
      });
    },
    unansweredCount(session = api.session) {
      if (!session) return 0;
      return allMockQuestions(mock).filter((q) => !isAnswered(q, session.answers[q.id])).length;
    },
  };
  return api;
}
