// Wall-clock based mock timer. Pure functions: state is {startedAt, deadlineAt} in epoch ms.
export const MOCK_DURATION_MS = 105 * 60 * 1000;

export function createSession(now, durationMs = MOCK_DURATION_MS, id = `mock-${now}`) {
  return { id, startedAt: now, deadlineAt: now + durationMs, answers: {}, flags: {}, submittedAt: null, auto: false };
}

/** remaining = max(0, deadlineAt - now). Not affected by tab visibility, pauses, or refreshes. */
export function remainingMs(session, now) {
  return Math.max(0, session.deadlineAt - now);
}

export function isExpired(session, now) {
  return now >= session.deadlineAt;
}

export function elapsedMs(session, now) {
  const end = session.submittedAt != null ? session.submittedAt : Math.min(now, session.deadlineAt);
  return Math.max(0, end - session.startedAt);
}

/** A session blocks creating another one while it is neither submitted nor locked. */
export function hasActiveSession(session) {
  return !!session && session.submittedAt == null;
}

/**
 * Decide what to do with a stored session on app load.
 * - 'none': nothing stored  - 'running': still counting down  - 'expired': past deadline, must be auto-submitted
 * - 'finished': already submitted
 */
export function sessionStatus(session, now) {
  if (!session) return 'none';
  if (session.submittedAt != null) return 'finished';
  return isExpired(session, now) ? 'expired' : 'running';
}

/** Time recorded for an auto-submitted session is the deadline, not the (later) load time. */
export function submissionTime(session, now, auto) {
  return auto ? Math.min(now, session.deadlineAt) : now;
}
