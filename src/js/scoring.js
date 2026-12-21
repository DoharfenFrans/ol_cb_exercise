// Deterministic scoring and answer validation. Pure functions, no DOM, no storage.
import { wordCount } from './util.js';

export const HINT_PENALTY = 0.1; // each hint used costs 10% of the question score (never blocks completion)
export const MAX_HINT_PENALTY = 0.2;

/** Strip comments so a "never use eval" comment cannot satisfy or fail a check. */
export function prepareText(text, lang) {
  let t = String(text || '').replace(/\r\n/g, '\n');
  if (lang === 'bash' || lang === 'sh') {
    t = t.split('\n').filter((l) => !/^\s*#(?!!)/.test(l)).join('\n');
  } else if (lang === 'sql' || lang === 'tsql') {
    t = t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, '');
  }
  return t;
}

function firstMatch(patterns, text) {
  const hits = [];
  for (const p of patterns || []) {
    const re = new RegExp(p.source, p.flags.replace('g', ''));
    const m = re.exec(text);
    hits.push(m ? { index: m.index, text: m[0] } : null);
  }
  return hits;
}

function lisLength(nums) {
  const best = nums.map(() => 1);
  let max = nums.length ? 1 : 0;
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < i; j++) if (nums[j] < nums[i]) best[i] = Math.max(best[i], best[j] + 1);
    max = Math.max(max, best[i]);
  }
  return max;
}

/**
 * Evaluate one rubric criterion against prepared text.
 * `any` with `atLeast` n gives partial credit (matched/n). `order` rewards the longest in-order run.
 */
export function evalCriterion(c, text) {
  let fraction = 1;
  let evidence = '';
  if (c.any && c.any.length) {
    const hits = firstMatch(c.any, text).filter(Boolean);
    const need = c.atLeast || 1;
    fraction = Math.min(fraction, Math.min(1, hits.length / need));
    if (need === 1 && hits.length === 0) fraction = 0;
    if (hits.length) evidence = hits.map((x) => x.text.trim()).slice(0, 3).join(' | ');
  }
  if (c.all && c.all.length) {
    const hits = firstMatch(c.all, text);
    const found = hits.filter(Boolean);
    fraction = Math.min(fraction, found.length / c.all.length);
    if (found.length && !evidence) evidence = found.map((x) => x.text.trim()).slice(0, 3).join(' | ');
  }
  if (c.order && c.order.length) {
    const hits = firstMatch(c.order, text);
    const positions = hits.filter(Boolean).map((x) => x.index);
    const run = lisLength(positions);
    fraction = Math.min(fraction, run / c.order.length);
    if (positions.length) evidence = `${positions.length}/${c.order.length} steps found, ${run} in correct order`;
  }
  if (c.none && c.none.length) {
    const bad = firstMatch(c.none, text).filter(Boolean);
    if (bad.length) { fraction = 0; evidence = `found: ${bad[0].text.trim()}`; }
  }
  if (c.partial === false && fraction < 1) fraction = 0;
  const earned = Math.round(c.points * fraction * 100) / 100;
  return { id: c.id, label: c.label, category: c.category || 'reasoning', points: c.points, earned, fraction, met: fraction >= 0.999, evidence, feedback: fraction >= 0.999 ? (c.good || '') : c.fix };
}

export function gradeRubricPart(part, rawText) {
  const raw = String(rawText || '');
  const text = prepareText(raw, part.input === 'code' ? part.lang : 'text');
  const words = wordCount(raw);
  const blank = raw.trim() === '';
  // A blank answer earns nothing, even for "must not contain" style checks.
  const results = part.criteria.map((c) => (blank
    ? { id: c.id, label: c.label, category: c.category || 'reasoning', points: c.points, earned: 0, fraction: 0, met: false, evidence: '', feedback: c.fix }
    : evalCriterion(c, c.raw ? raw : text)));
  let earned = results.reduce((a, r) => a + r.earned, 0);
  const max = results.reduce((a, r) => a + r.points, 0);
  const notes = [];
  if (part.minWords && words < part.minWords) {
    // Short answers cannot score above half: prevents keyword lists from earning full marks.
    const cap = max * 0.5;
    if (earned > cap) { earned = cap; notes.push(`Answer is short (${words} words; aim for at least ${part.minWords}). Score capped at 50% of this part.`); }
  }
  if (part.maxWords && words > part.maxWords) {
    // Short, structured answers score better than long ones: a 10% deduction for rambling.
    earned = earned * 0.9;
    notes.push(`Answer is long (${words} words; keep it under about ${part.maxWords}). 10% deducted: short, structured answers score better than long ones.`);
  }
  return { id: part.id, label: part.label, earned: Math.round(earned * 100) / 100, max, criteria: results, words, notes, empty: raw.trim() === '' };
}

export function gradeMcq(q, selected) {
  const sel = new Set(selected || []);
  const correct = q.options.filter((o) => o.correct).map((o) => o.id);
  const tp = correct.filter((id) => sel.has(id)).length;
  const fp = [...sel].filter((id) => !correct.includes(id)).length;
  let ratio;
  if (!q.multi) ratio = sel.size === 1 && tp === 1 ? 1 : 0;
  else ratio = Math.max(0, (tp - fp) / correct.length); // documented partial credit
  const exact = tp === correct.length && fp === 0;
  return {
    kind: 'mcq', ratio: exact ? 1 : ratio, exact, selected: [...sel], correct, tp, fp, missed: correct.length - tp,
    perOption: q.options.map((o) => ({ id: o.id, selected: sel.has(o.id), correct: o.correct, ok: sel.has(o.id) === o.correct })),
  };
}

/** Order questions: credit = fraction of item pairs placed in the correct relative order. */
export function gradeOrder(q, order) {
  const correct = q.items.map((i) => i.id);
  const pos = new Map((order || []).map((id, i) => [id, i]));
  let good = 0;
  let total = 0;
  for (let i = 0; i < correct.length; i++) {
    for (let j = i + 1; j < correct.length; j++) {
      total++;
      if (pos.has(correct[i]) && pos.has(correct[j]) && pos.get(correct[i]) < pos.get(correct[j])) good++;
    }
  }
  const exactPositions = correct.filter((id, i) => (order || [])[i] === id).length;
  const ratio = total ? good / total : 0;
  return { kind: 'order', ratio, exact: ratio === 1, exactPositions, total: correct.length, order: order || [] };
}

export const SPOKEN_MIN_WORDS = 40;

export function gradeSpoken(q, answer) {
  const a = answer || {};
  const words = wordCount(a.transcript);
  const checks = a.checks || {};
  const rubric = q.selfReview;
  const totalPts = rubric.reduce((s, c) => s + c.points, 0);
  const earnedChecks = rubric.reduce((s, c) => s + (checks[c.id] ? c.points : 0), 0);
  const eligible = words >= SPOKEN_MIN_WORDS;
  const inRange = words >= 65 && words <= 160;
  return {
    kind: 'spoken', words, eligible, inRange, ratio: eligible && totalPts ? earnedChecks / totalPts : 0,
    reviewed: Object.keys(checks).length > 0, exact: eligible && earnedChecks === totalPts,
    notes: eligible ? [] : [`Transcript has ${words} words; at least ${SPOKEN_MIN_WORDS} are needed before self-review counts.`],
  };
}

export function gradeRubric(q, answer) {
  const parts = q.parts.map((p) => gradeRubricPart(p, ((answer && answer.parts) || {})[p.id]));
  const earned = parts.reduce((a, p) => a + p.earned, 0);
  const max = parts.reduce((a, p) => a + p.max, 0);
  const byCategory = {};
  parts.forEach((p) => p.criteria.forEach((c) => {
    byCategory[c.category] = byCategory[c.category] || { earned: 0, max: 0 };
    byCategory[c.category].earned += c.earned;
    byCategory[c.category].max += c.points;
  }));
  return { kind: 'rubric', parts, earned, max, ratio: max ? earned / max : 0, exact: earned >= max - 1e-9, byCategory };
}

/** Grade any question. Returns detail plus `ratio` in 0..1. */
export function gradeQuestion(q, answer) {
  switch (q.kind) {
    case 'mcq': return gradeMcq(q, answer);
    case 'order': return gradeOrder(q, answer);
    case 'spoken': return gradeSpoken(q, answer);
    case 'rubric': return gradeRubric(q, answer);
    default: throw new Error(`Unknown question kind: ${q.kind}`);
  }
}

/** Validate that an answer is complete enough to submit. */
export function validateAnswer(q, answer) {
  const problems = [];
  switch (q.kind) {
    case 'mcq':
      if (!answer || answer.length === 0) problems.push(q.multi ? 'Select at least one option.' : 'Select one option.');
      break;
    case 'order':
      if (!answer || answer.length !== q.items.length) problems.push('Arrange all items.');
      break;
    case 'spoken':
      if (!answer || wordCount(answer.transcript) === 0) problems.push('Write your transcript first.');
      break;
    case 'rubric':
      for (const p of q.parts) {
        const v = ((answer && answer.parts) || {})[p.id];
        if (!v || !String(v).trim()) problems.push(`"${p.label}" is empty.`);
      }
      break;
    default:
  }
  return { ok: problems.length === 0, problems };
}

export function isAnswered(q, answer) {
  switch (q.kind) {
    case 'mcq': return !!answer && answer.length > 0;
    case 'order': return !!answer && answer.length > 0;
    case 'spoken': return !!answer && wordCount(answer.transcript) > 0;
    case 'rubric': return q.parts.some((p) => ((answer && answer.parts) || {})[p.id] && String(answer.parts[p.id]).trim());
    default: return false;
  }
}

/** Apply hint penalty. Returns the visible score breakdown. */
export function applyHints(ratio, hintsUsed) {
  const penalty = Math.min(MAX_HINT_PENALTY, (hintsUsed || 0) * HINT_PENALTY);
  const final = Math.max(0, ratio - (ratio > 0 ? penalty : 0));
  return { raw: ratio, hints: hintsUsed || 0, penalty: ratio > 0 ? Math.min(penalty, ratio) : 0, final };
}

export function interpretScore(total) {
  if (total >= 85) return { band: '85-100', label: 'Strong readiness', advice: 'Review any missed advanced items.' };
  if (total >= 70) return { band: '70-84', label: 'Reasonable foundation', advice: 'Revisit the weak sections.' };
  if (total >= 55) return { band: '55-69', label: 'Significant gaps', advice: 'Repeat focused practice before sitting the mock again.' };
  return { band: 'below 55', label: 'Return to the lessons', advice: 'Work through the modules again, then retry.' };
}
