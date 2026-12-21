// Question widgets: inputs (shared by practice and mock), hints, correction / answer key.
import { h, wordCount, seededShuffle, pct } from '../util.js';
import { renderMarkdown, codeBlock, inline } from '../md.js';
import { gradeQuestion, validateAnswer, applyHints, HINT_PENALTY, MAX_HINT_PENALTY, SPOKEN_MIN_WORDS } from '../scoring.js';
import { MODULE_BY_ID, LESSON_INDEX } from '../content/index.js';
import { confirmDialog } from './modal.js';

let uid = 0;
export const md = (src, cls = '') => h('div', { class: `md ${cls}`.trim(), html: renderMarkdown(src) });
const ih = (tag, attrs, text) => h(tag, { ...attrs, html: inline(text) });

export const KIND_LABEL = { mcq: 'Multiple choice', order: 'Ordering', rubric: 'Written / code (rubric)', spoken: 'Spoken (self-review)' };
export const CATEGORY_LABEL = { objective: 'Correctness', reasoning: 'Reasoning', safety: 'Safety', style: 'Style' };

export function defaultAnswer(q, draft) {
  if (draft !== undefined) return draft;
  if (q.kind === 'mcq') return [];
  if (q.kind === 'order') {
    const ids = q.items.map((i) => i.id);
    let s = seededShuffle(ids, q.id);
    if (s.every((v, i) => v === ids[i])) s = [...s.slice(1), s[0]];
    return s;
  }
  if (q.kind === 'rubric') return { parts: {} };
  return { transcript: '', checks: {} };
}

// ---------------------------------------------------------------- inputs
export function buildInput(q, answer, onChange, opts = {}) {
  const dis = !!opts.disabled;
  if (q.kind === 'mcq') {
    const name = `opt-${q.id}-${++uid}`;
    const wrap = h('div', { class: 'options', role: q.multi ? 'group' : 'radiogroup', 'aria-label': q.multi ? 'Select all that apply' : 'Select one' });
    if (q.multi) wrap.appendChild(h('p', { class: 'muted small' }, 'Multiple select: choose all that apply.'));
    const sel = new Set(answer);
    q.options.forEach((o) => {
      const input = h('input', { type: q.multi ? 'checkbox' : 'radio', name, value: o.id, checked: sel.has(o.id), disabled: dis });
      input.addEventListener('change', () => {
        const vals = [...wrap.querySelectorAll('input')].filter((i) => i.checked).map((i) => i.value);
        onChange(vals);
      });
      wrap.appendChild(h('label', { class: 'option' }, input, ih('span', { class: 'optext' }, o.text)));
    });
    return wrap;
  }
  if (q.kind === 'order') {
    let cur = answer.slice();
    const ol = h('ol', { class: 'orderlist' });
    const draw = (focusIdx) => {
      ol.replaceChildren(...cur.map((id, i) => {
        const it = q.items.find((x) => x.id === id);
        return h('li', {},
          ih('span', { class: 'ordtext' }, it.text),
          h('span', { class: 'ordbtns' },
            h('button', { type: 'button', class: 'btn tiny', disabled: dis || i === 0, 'aria-label': `Move step ${i + 1} up`, onclick: () => move(i, -1) }, '↑'),
            h('button', { type: 'button', class: 'btn tiny', disabled: dis || i === cur.length - 1, 'aria-label': `Move step ${i + 1} down`, onclick: () => move(i, 1) }, '↓')));
      }));
      if (focusIdx !== undefined) {
        const b = ol.children[focusIdx] && ol.children[focusIdx].querySelectorAll('button');
        if (b) { const t = [...b].find((x) => !x.disabled); if (t) t.focus(); }
      }
    };
    const move = (i, d) => { const j = i + d; [cur[i], cur[j]] = [cur[j], cur[i]]; draw(j); onChange(cur.slice()); };
    draw();
    return h('div', {}, h('p', { class: 'muted small' }, 'Use the arrows to put the steps in order (first step at the top).'), ol);
  }
  if (q.kind === 'rubric') {
    const wrap = h('div', { class: 'parts' });
    const val = { parts: { ...(answer.parts || {}) } };
    q.parts.forEach((p) => {
      const ta = h('textarea', {
        class: p.input === 'code' ? 'code' : 'prose', rows: p.input === 'code' ? 16 : 9, spellcheck: p.input === 'code' ? 'false' : 'true',
        id: `ta-${q.id}-${p.id}`, placeholder: p.placeholder || '', disabled: dis, 'aria-label': p.label, autocapitalize: 'off',
      }, val.parts[p.id] || '');
      const count = h('span', { class: 'muted small' });
      const upd = () => { const w = wordCount(ta.value); count.textContent = `${w} words${p.minWords ? ` (aim for ${p.minWords}${p.maxWords ? ' to ' + p.maxWords : '+'}; short and structured scores best)` : ''}`; };
      ta.addEventListener('input', () => { val.parts[p.id] = ta.value; upd(); onChange({ parts: { ...val.parts } }); });
      upd();
      wrap.appendChild(h('div', { class: 'part' }, h('label', { for: ta.id, class: 'partlabel' }, p.label, p.lang ? h('span', { class: 'pill' }, p.lang) : null), ta, count));
    });
    return wrap;
  }
  // spoken
  const val = { transcript: answer.transcript || '', checks: { ...(answer.checks || {}) } };
  const ta = h('textarea', { class: 'prose', rows: 10, id: `ta-${q.id}`, placeholder: 'Type what you would say in 30 to 60 seconds...', disabled: dis, 'aria-label': 'Transcript' }, val.transcript);
  const meter = h('div', { class: 'meter muted small', 'aria-live': 'polite' });
  const upd = () => {
    const w = wordCount(ta.value);
    const sec = Math.round(w / 2.3);
    const state = w === 0 ? '' : w < SPOKEN_MIN_WORDS ? 'Too short to review' : w < 65 ? 'A little short (aim for 80 to 150 words)' : w <= 160 ? 'Good length for 30 to 60 seconds' : 'Too long: trim to under about 150 words';
    meter.textContent = `${w} words, about ${sec} s at a normal pace. ${state}`;
  };
  ta.addEventListener('input', () => { val.transcript = ta.value; upd(); onChange({ transcript: val.transcript, checks: { ...val.checks } }); });
  upd();
  const box = h('div', {}, ta, meter);
  if (opts.selfReview) {
    box.appendChild(h('fieldset', { class: 'selfreview' }, h('legend', {}, 'Self-review (be honest, this is your score)'),
      q.selfReview.map((c) => {
        const cb = h('input', { type: 'checkbox', checked: !!val.checks[c.id], disabled: dis });
        cb.addEventListener('change', () => { val.checks[c.id] = cb.checked; onChange({ transcript: val.transcript, checks: { ...val.checks } }); });
        return h('label', { class: 'option' }, cb, h('span', {}, c.label));
      })));
  }
  return box;
}

// ---------------------------------------------------------------- correction
function pill(text, cls = '') { return h('span', { class: `pill ${cls}`.trim() }, text); }

function relatedLinks(q) {
  const links = (q.related || []).map((id) => {
    const l = LESSON_INDEX[id];
    return l ? h('a', { href: `#/module/${l.module}?lesson=${encodeURIComponent(id)}` }, l.lesson.title) : null;
  }).filter(Boolean);
  if (!links.length) return null;
  return h('div', {}, h('h4', {}, 'Related lessons'), h('ul', {}, links.map((a) => h('li', {}, a))));
}

function keyBlocks(q) {
  return h('div', { class: 'keyblocks' },
    h('h4', {}, 'Step-by-step reasoning'), md(q.steps || ''),
    h('h4', {}, 'Evidence in the prompt'), md(q.evidence || ''),
    h('h4', {}, 'Common mistakes'), md(q.mistakes || ''),
    h('h4', {}, 'Interview-style explanation'), md(q.interview || ''),
    relatedLinks(q));
}

function scoreBanner(ratio, hintsUsed, label = 'Score') {
  const s = applyHints(ratio, hintsUsed);
  const rows = [h('span', {}, `Raw ${pct(s.raw)}`)];
  if (s.hints) rows.push(h('span', { class: 'penalty' }, `Hints used: ${s.hints} (penalty −${pct(s.penalty)})`));
  rows.push(h('strong', {}, `${label}: ${pct(s.final)}`));
  return h('div', { class: `scorebanner ${s.final >= 0.85 ? 'good' : s.final >= 0.55 ? 'mid' : 'low'}` }, rows);
}

function mcqCorrection(q, detail) {
  const sel = new Set(detail.selected);
  const body = h('div', {});
  body.appendChild(h('ul', { class: 'optreview' }, q.options.map((o) => h('li', { class: o.correct ? 'right' : 'wrong' },
    h('div', { class: 'optline' },
      pill(o.correct ? '✓ Correct option' : '✗ Incorrect option', o.correct ? 'ok' : 'bad'),
      sel.has(o.id) ? pill('You selected', 'info') : null,
      ih('span', {}, o.text)),
    ih('p', { class: 'why' }, o.why)))));
  if (q.multi) body.appendChild(h('p', { class: 'muted small' }, `Partial-credit policy for multiple select: credit = (correct options chosen − wrong options chosen) ÷ number of correct options, never below 0. You chose ${detail.tp} correct and ${detail.fp} wrong of ${detail.correct.length} correct options.`));
  else body.appendChild(h('p', { class: 'muted small' }, 'Single select: full credit for the correct option, none otherwise.'));
  return body;
}

function rubricCorrection(q, detail, answer) {
  const body = h('div', {});
  detail.parts.forEach((p, idx) => {
    const part = q.parts[idx];
    const rows = p.criteria.map((c) => h('tr', { class: c.met ? 'met' : c.earned > 0 ? 'partial' : 'miss' },
      h('td', {}, c.met ? '✓' : c.earned > 0 ? '◐' : '✗'),
      h('td', {}, c.label, h('div', { class: 'small muted' }, c.evidence ? `Evidence: ${c.evidence}` : (c.met ? '' : 'No matching evidence found in your answer.'))),
      h('td', {}, pill(CATEGORY_LABEL[c.category] || c.category, `cat-${c.category}`)),
      h('td', { class: 'num' }, `${c.earned}/${c.points}`),
      h('td', { class: 'small' }, c.met ? (c.feedback || '') : c.feedback)));
    body.appendChild(h('div', { class: 'partresult' },
      h('h4', {}, `${p.label}: ${Math.round(p.earned * 10) / 10}/${p.max}`),
      p.empty ? h('p', { class: 'muted' }, 'This part was left empty.') : null,
      p.notes.map((n) => h('p', { class: 'penalty' }, n)),
      h('div', { class: 'tablewrap' }, h('table', { class: 'crit' }, h('thead', {}, h('tr', {}, ['', 'Criterion', 'Type', 'Points', 'Feedback / what to add'].map((t) => h('th', {}, t)))), h('tbody', {}, rows))),
      ((answer && answer.parts && answer.parts[p.id]) ? h('details', {}, h('summary', {}, 'Your answer'), h('div', { html: codeBlock(answer.parts[p.id], part.input === 'code' ? part.lang : 'text') })) : null),
      part.reference ? h('details', { open: true }, h('summary', {}, 'Reference answer (other equivalent answers also score)'),
        part.reference.lang ? h('div', { html: codeBlock(part.reference.text, part.reference.lang) }) : h('div', { class: 'refText' }, part.reference.text)) : null));
  });
  const cats = Object.entries(detail.byCategory);
  if (cats.length) body.appendChild(h('p', { class: 'small muted' }, 'Score by type: ', cats.map(([k, v]) => `${CATEGORY_LABEL[k] || k} ${Math.round(v.earned * 10) / 10}/${v.max}`).join('  ·  '), '. Correctness checks are objective patterns; style checks never outweigh them.'));
  body.appendChild(h('p', { class: 'muted small' }, 'Limits: rubric checks look for equivalent patterns in your text. They do not run Bash, SQL Server or kubectl, so a correct answer written in an unusual way may lose points, and a wrong one may gain some. Treat the score as an estimate.'));
  if (q.tests) {
    body.appendChild(h('h4', {}, 'Test cases and expected exit codes (deterministic fixture)'));
    body.appendChild(h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Case', 'Arguments', 'Expected exit', 'Expected output'].map((t) => h('th', {}, t)))),
      h('tbody', {}, q.tests.map((t) => h('tr', {}, h('td', {}, t.name), h('td', {}, h('code', {}, t.args.join(' '))), h('td', { class: 'num' }, String(t.exit)), h('td', {}, h('code', {}, t.out))))))));
  }
  if (q.lineNotes) {
    body.appendChild(h('h4', {}, 'Reference script: what each important part does'));
    body.appendChild(h('ul', {}, q.lineNotes.map(([line, why]) => h('li', {}, h('code', {}, line), ' ', why))));
  }
  return body;
}

function orderCorrection(q, detail) {
  const mine = detail.order.map((id) => q.items.find((i) => i.id === id)).filter(Boolean);
  return h('div', { class: 'twocol' },
    h('div', {}, h('h4', {}, 'Your order'), h('ol', {}, mine.map((it, i) => h('li', { class: it.id === q.items[i].id ? 'right' : 'wrong' }, ih('span', {}, it.text))))),
    h('div', {}, h('h4', {}, 'Recommended order, with reasons'), h('ol', {}, q.items.map((it) => h('li', {}, ih('div', {}, it.text), ih('p', { class: 'why' }, it.why))))),
    h('p', { class: 'muted small' }, `Credit is the share of step pairs in the right relative order (${detail.exact ? 'all pairs correct' : `${detail.exactPositions} of ${detail.total} steps in the exact position`}). Reasonable alternatives exist; the reasons matter most.`));
}

function spokenCorrection(q, detail, answer) {
  const checks = (answer && answer.checks) || {};
  return h('div', {},
    h('p', {}, `Your transcript: ${detail.words} words.`, detail.notes.map((n) => h('span', { class: 'penalty' }, ` ${n}`))),
    h('ul', {}, q.selfReview.map((c) => h('li', {}, `${checks[c.id] ? '✓' : '✗'} ${c.label}`))),
    h('h4', {}, 'Model answer (about 45 seconds)'), h('div', { class: 'refText' }, q.modelAnswer),
    h('p', { class: 'muted small' }, 'This score comes from your own self-review. No audio is recorded or analysed, so delivery, pace and pronunciation are not evaluated. The real assessment may evaluate them.'));
}

/** Corrector and answer key for one question. */
export function renderCorrection(q, answer, detail = gradeQuestion(q, answer), opts = {}) {
  const wrap = h('section', { class: 'answerkey', 'aria-label': 'Corrector and answer key' }, h('h3', {}, 'Corrector & Answer Key'));
  if (opts.banner !== false && detail.ratio !== undefined) wrap.appendChild(scoreBanner(detail.ratio, opts.hints || 0));
  wrap.appendChild(q.kind === 'mcq' ? mcqCorrection(q, detail) : q.kind === 'order' ? orderCorrection(q, detail) : q.kind === 'spoken' ? spokenCorrection(q, detail, answer) : rubricCorrection(q, detail, answer));
  wrap.appendChild(keyBlocks(q));
  return wrap;
}

/** Answer key without a graded attempt (explicit reveal in study mode). */
export function renderRevealedKey(q) {
  const wrap = h('section', { class: 'answerkey', 'aria-label': 'Answer key' }, h('h3', {}, 'Answer key (revealed)'));
  if (q.kind === 'mcq') {
    wrap.appendChild(h('ul', { class: 'optreview' }, q.options.map((o) => h('li', { class: o.correct ? 'right' : 'wrong' }, h('div', { class: 'optline' }, pill(o.correct ? '✓ Correct option' : '✗ Incorrect option', o.correct ? 'ok' : 'bad'), ih('span', {}, o.text)), ih('p', { class: 'why' }, o.why)))));
  } else if (q.kind === 'order') {
    wrap.appendChild(h('ol', {}, q.items.map((it) => h('li', {}, ih('div', {}, it.text), ih('p', { class: 'why' }, it.why)))));
  } else if (q.kind === 'spoken') {
    wrap.appendChild(h('div', { class: 'refText' }, q.modelAnswer));
  } else {
    q.parts.forEach((p) => {
      wrap.appendChild(h('h4', {}, p.label));
      wrap.appendChild(h('ul', {}, p.criteria.map((c) => h('li', {}, `${c.label} (${c.points} pts): `, c.fix))));
      if (p.reference) wrap.appendChild(p.reference.lang ? h('div', { html: codeBlock(p.reference.text, p.reference.lang) }) : h('div', { class: 'refText' }, p.reference.text));
    });
    if (q.tests) wrap.appendChild(h('p', { class: 'muted small' }, `${q.tests.length} grader test cases are listed after you submit.`));
  }
  wrap.appendChild(keyBlocks(q));
  return wrap;
}

// ---------------------------------------------------------------- practice runner
export function bookmarkButton(store, key, label = 'Bookmark') {
  const b = h('button', { type: 'button', class: 'btn tiny', 'aria-pressed': String(!!store.state.bookmarks[key]) });
  const paint = () => { const on = !!store.state.bookmarks[key]; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '★ Bookmarked' : `☆ ${label}`; };
  b.addEventListener('click', () => { store.toggleBookmark(key); paint(); });
  paint();
  return b;
}

/** Interactive question card for study/practice mode. */
export function mountQuestion(q, { store, onChange, open = false }) {
  const root = h('article', { class: 'qcard', id: `q-${q.id}` });
  let retrying = false;
  let answer = defaultAnswer(q, store.state.drafts[q.id]);
  const notify = () => { if (onChange) onChange(); };

  const hintArea = () => {
    if (!q.hints || !q.hints.length) return null;
    const used = store.hintsUsed(q.id);
    const box = h('div', { class: 'hints' });
    for (let i = 0; i < used; i++) box.appendChild(h('div', { class: 'hint' }, h('strong', {}, `Hint ${i + 1}: `), ih('span', {}, q.hints[i])));
    if (used < q.hints.length) {
      box.appendChild(h('button', { type: 'button', class: 'btn', onclick: () => { store.useHint(q.id, q.hints.length); render(); } }, `Show hint ${used + 1} of ${q.hints.length}`));
      box.appendChild(h('span', { class: 'muted small' }, ` Each hint used lowers this attempt's score by ${HINT_PENALTY * 100}% (max ${MAX_HINT_PENALTY * 100}%). It never blocks completion.`));
    }
    return box;
  };

  function render() {
    const last = store.lastAttempt(q.id);
    const showResult = !!last && !retrying;
    const head = h('header', { class: 'qhead' },
      h('div', {}, h('h3', {}, q.title),
        h('div', { class: 'badges' }, pill(q.level, `lvl-${q.level}`), pill(KIND_LABEL[q.kind]), pill(q.topic), pill(`~${q.minutes} min`),
          last ? pill(`Best ${pct(Math.max(...store.state.attempts[q.id].map((a) => a.final)))}`, 'info') : null)),
      bookmarkButton(store, q.id));
    const children = [head, md(q.prompt, 'prompt')];
    if (showResult) {
      const detail = gradeQuestion(q, last.answer);
      children.push(renderCorrection(q, last.answer, detail, { hints: last.hints }));
      children.push(h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary', onclick: () => { retrying = true; answer = defaultAnswer(q, last.answer); store.saveDraft(q.id, answer); render(); } }, 'Retry this challenge'),
        h('span', { class: 'muted small' }, `Attempt ${store.state.attempts[q.id].length}. Retrying keeps your last answer so you can improve it.`)));
    } else {
      children.push(buildInput(q, answer, (v) => { answer = v; store.saveDraft(q.id, v); const m = root.querySelector('.problems'); if (m) m.remove(); }, { selfReview: true }));
      const probs = h('div', { class: 'problems', role: 'alert' });
      const submit = h('button', { type: 'button', class: 'btn primary', onclick: () => {
        const v = validateAnswer(q, answer);
        if (!v.ok) { probs.replaceChildren(h('ul', {}, v.problems.map((p) => h('li', {}, p)))); root.querySelector('.actions').after(probs); return; }
        const detail = gradeQuestion(q, answer);
        const hints = store.hintsUsed(q.id);
        const fin = applyHints(detail.ratio, hints);
        store.recordAttempt(q.id, { at: Date.now(), answer, ratio: detail.ratio, hints, final: fin.final });
        retrying = false; render(); notify();
        root.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } }, 'Submit and check');
      const reveal = store.state.revealed[q.id] ? null : h('button', { type: 'button', class: 'btn', onclick: async () => {
        const ok = await confirmDialog({ title: 'Open the answer key?', body: 'You will see the solution without submitting an answer. Submitting first gives you a scored attempt and a personal correction.', confirmText: 'Show answer key' });
        if (ok) { store.reveal(q.id); render(); notify(); }
      } }, 'Show answer key without submitting');
      children.push(hintArea());
      children.push(h('div', { class: 'actions' }, submit, reveal));
      if (store.state.revealed[q.id]) children.push(h('details', { open: true }, h('summary', {}, 'Answer key (opened by you)'), renderRevealedKey(q)));
    }
    const noteKey = `q:${q.id}`;
    const note = h('textarea', { class: 'prose note', rows: 3, placeholder: 'Personal note for this question...', 'aria-label': 'Personal note' }, (store.state.notes[noteKey] || {}).text || '');
    note.addEventListener('input', () => store.setNote(noteKey, note.value));
    children.push(h('details', {}, h('summary', {}, 'My note'), note));
    root.replaceChildren(...children.filter(Boolean));
  }
  render();
  return root;
}
