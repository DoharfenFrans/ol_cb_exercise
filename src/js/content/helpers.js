// Constructors that keep content files compact and consistent.
const LETTERS = 'abcdefghijklmnop';

/** opts: [text, isCorrect, whyExplanation] */
export function mcq(o) {
  return {
    kind: 'mcq', multi: !!o.multi, ...base(o),
    options: o.opts.map((x, i) => ({ id: LETTERS[i], text: x[0], correct: !!x[1], why: x[2] })),
  };
}

/** items listed in the CORRECT order: [text, why]. The UI shuffles them. */
export function order(o) {
  return { kind: 'order', ...base(o), items: o.items.map((x, i) => ({ id: `s${i + 1}`, text: x[0], why: x[1] })) };
}

/** parts: [{id,label,input,lang,placeholder,minWords,criteria,reference}] */
export function rubric(o) {
  return { kind: 'rubric', ...base(o), parts: o.parts };
}

export function spoken(o) {
  return { kind: 'spoken', ...base(o), selfReview: o.selfReview || SPOKEN_RUBRIC, modelAnswer: o.modelAnswer, seconds: o.seconds || [30, 60] };
}

export const SPOKEN_RUBRIC = [
  { id: 'problem', label: 'Clear problem statement', points: 1 },
  { id: 'sequence', label: 'Logical sequence', points: 1 },
  { id: 'reasoning', label: 'Correct technical reasoning', points: 1 },
  { id: 'tradeoffs', label: 'Explanation of trade-offs', points: 1 },
  { id: 'delivery', label: 'Concise English and understandable delivery', points: 1 },
];

function base(o) {
  return {
    id: o.id, module: o.module, level: o.level, topic: o.topic, title: o.title, prompt: o.prompt,
    hints: o.hints || [], steps: o.steps, evidence: o.evidence, mistakes: o.mistakes, interview: o.interview,
    related: o.related || [], minutes: o.minutes || 3,
  };
}

/** Criterion helper. */
export function crit(id, label, points, spec, fix, category = 'reasoning') {
  return { id, label, points, category, fix, ...spec };
}

export const LEVELS = ['foundational', 'practical', 'advanced'];
