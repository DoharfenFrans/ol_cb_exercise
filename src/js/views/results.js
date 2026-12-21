import { h, pct, formatMinutes } from '../util.js';
import { MOCK, MODULE_BY_ID, ALL_QUESTIONS } from '../content/index.js';
import { createMockController, SECTION_WEIGHTS, scoreMock } from '../mock.js';
import { SECTION_MODULES, lastAttempt, isIncorrectAttempt, questionStatus } from '../progress.js';
import { renderCorrection, KIND_LABEL } from '../ui/question.js';
import { SPOKEN_MIN_WORDS } from '../scoring.js';
import { interpretScore } from '../scoring.js';
import { pageHeader, link, progressBar } from '../ui/common.js';
import { renderMarkdown } from '../md.js';

function sectionRecs(r) {
  return r.scored.sections.filter((s) => s.earned / s.max < 0.7).map((s) => ({ s, mods: SECTION_MODULES[s.id].map((id) => MODULE_BY_ID[id]) }));
}

function mockDetail(store, result, redraw) {
  const ctl = createMockController(store, MOCK);
  const root = h('div', {});
  let incorrectOnly = false;
  const sc = result.scored;
  const band = interpretScore(sc.total);
  const mins = Math.round(result.durationMs / 60000);
  root.appendChild(h('section', { class: 'card hero' },
    h('div', {}, h('div', { class: 'bigscore' }, `${sc.total}`, h('span', { class: 'small' }, ` / ${sc.max}`)), h('strong', {}, band.label), h('p', {}, `${band.advice} (band ${band.band})`)),
    h('div', { class: 'muted' }, h('div', {}, `Submitted ${new Date(result.submittedAt).toLocaleString()}${result.auto ? ' (auto-submitted at zero)' : ''}`), h('div', {}, `Time used: ${formatMinutes(result.durationMs / 1000)} of 105 min`), h('div', {}, `Unanswered: ${sc.sections.reduce((n, s) => n + s.unanswered.length, 0)} item(s)`))));
  const ig = result.integrity || { tabSwitches: 0, pastes: 0 };
  root.appendChild(h('div', { class: `notice ${ig.tabSwitches || ig.pastes ? 'warn' : ''}` }, h('strong', {}, 'Independent-work log (practice only): '), `${ig.tabSwitches} tab switch(es), ${ig.pastes} paste event(s). The real platform records pasting, tab changes and AI usage, so train to answer without them. This does not change your score.`));
  root.appendChild(h('div', { class: 'notice' }, 'This is a local estimate from transparent rubrics and fixed fixtures. It does not predict the employer\'s actual result. No Bash, SQL Server or Kubernetes was executed, and the spoken part is your own self-review of a typed transcript.'));
  root.appendChild(h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Section', 'Score', '%', 'Unanswered'].map((t) => h('th', {}, t)))),
    h('tbody', {}, sc.sections.map((s) => h('tr', {}, h('td', {}, s.title), h('td', { class: 'num' }, `${Math.round(s.earned * 10) / 10}/${s.max}`), h('td', {}, progressBar(s.earned / s.max, s.title)), h('td', {}, s.unanswered.length ? `${s.unanswered.length} of ${s.items.length}` : '0')))))));
  const recs = sectionRecs(result);
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Weak-area recommendations'),
    recs.length ? h('ul', {}, recs.map(({ s, mods }) => h('li', {}, `${s.title}: ${pct(s.earned / s.max)}. Review `, mods.map((m, i) => [i ? ', ' : '', link(`#/module/${m.id}`, m.title)]), '.'))) : h('p', {}, 'All sections are at 70% or above. Review the missed items below for advanced details.'),
    h('div', { class: 'actions' }, link('#/practice?filter=incorrect', 'Retry incorrect practice questions', 'btn'))));

  const list = h('div', {});
  const toggle = h('label', { class: 'option inline' }, h('input', { type: 'checkbox', onchange: (e) => { incorrectOnly = e.target.checked; draw(); } }), h('span', {}, 'Review incorrect only (less than full credit)'));
  function draw() {
    list.replaceChildren();
    MOCK.sections.forEach((sec) => {
      const ss = result.scored.sections.find((x) => x.id === sec.id);
      const items = sec.questions.filter((q) => { if (!incorrectOnly) return true; const it = ss.items.find((i) => i.id === q.id); return it.earned < it.max - 1e-9; });
      if (!items.length) return;
      list.appendChild(h('h2', { class: 'sechead' }, `${sec.title} · ${Math.round(ss.earned * 10) / 10}/${ss.max}`));
      items.forEach((q) => {
        const it = ss.items.find((i) => i.id === q.id);
        const ans = result.answers[q.id];
        const answer = q.kind === 'spoken' ? { ...(ans || {}), checks: (result.selfReview || {})[q.id] || {} } : ans === undefined ? (q.kind === 'mcq' ? [] : q.kind === 'order' ? [] : q.kind === 'rubric' ? { parts: {} } : { transcript: '', checks: {} }) : ans;
        const card = h('article', { class: 'qcard' }, h('header', { class: 'qhead' }, h('div', {}, h('h3', {}, q.title), h('div', { class: 'badges' }, h('span', { class: 'pill' }, KIND_LABEL[q.kind]), !it.answered ? h('span', { class: 'pill bad' }, 'Unanswered') : null, result.flags && result.flags[q.id] ? h('span', { class: 'pill info' }, '⚑ flagged') : null)), h('strong', {}, `${it.earned}/${Math.round(it.max * 100) / 100} pts`)));
        const prompt = h('details', {}, h('summary', {}, 'Question text'), h('div', { class: 'md', html: renderMarkdown(q.prompt) }));
        card.appendChild(prompt);
        if (q.kind === 'spoken') {
          const checks = { ...(answer.checks || {}) };
          const fs = h('fieldset', { class: 'selfreview' }, h('legend', {}, 'Self-review your spoken explanation'),
            h('p', { class: 'muted small' }, `Tick each criterion your transcript honestly meets. Counts only if the transcript has at least ${SPOKEN_MIN_WORDS} words.`),
            q.selfReview.map((c) => { const cb = h('input', { type: 'checkbox', checked: !!checks[c.id] }); cb.addEventListener('change', () => { checks[c.id] = cb.checked; ctl.setSelfReview(result.id, q.id, { ...checks }); redraw(); }); return h('label', { class: 'option' }, cb, h('span', {}, c.label)); }));
          card.appendChild(fs);
          if (ans && ans.transcript) card.appendChild(h('details', { open: true }, h('summary', {}, 'Your transcript'), h('div', { class: 'refText' }, ans.transcript)));
        }
        const detail = it.detail;
        card.appendChild(renderCorrection(q, answer, detail, { banner: false }));
        list.appendChild(card);
      });
    });
    if (!list.childNodes.length) list.appendChild(h('p', { class: 'muted' }, 'Everything received full credit.'));
  }
  draw();
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Corrections & full answer key'), toggle, list));
  return root;
}

export function resultsView(ctx, params) {
  const { store } = ctx;
  const root = h('div', {});
  const results = store.state.mock.results;
  root.appendChild(pageHeader('Results & Answer Key', 'Mock results with full corrections, and a review of your practice attempts.'));
  const body = h('div', {});
  const picker = h('div', { class: 'tabs' });
  let sel = params.id && results.some((r) => r.id === params.id) ? params.id : (results[0] && results[0].id);
  let tab = params.tab === 'practice' || !results.length ? 'practice' : 'mock';

  function drawMock() {
    const r = results.find((x) => x.id === sel);
    if (!r) return h('div', { class: 'card' }, h('p', {}, 'No mock has been submitted yet.'), link('#/mock', 'Go to the final mock', 'btn primary'));
    const s = h('select', { 'aria-label': 'Choose mock result' }, results.map((x) => h('option', { value: x.id, selected: x.id === sel }, `${new Date(x.submittedAt).toLocaleString()} · ${x.scored.total}/100`)));
    s.addEventListener('change', () => { sel = s.value; draw(); });
    const wrap = h('div', {}, results.length > 1 ? h('label', { class: 'filter' }, h('span', { class: 'small muted' }, 'Attempt'), s) : null, mockDetail(store, r, () => { const y = window.scrollY; draw(); window.scrollTo(0, y); }));
    return wrap;
  }

  function drawPractice() {
    const attempted = ALL_QUESTIONS.filter((q) => lastAttempt(store.state, q.id));
    if (!attempted.length) return h('div', { class: 'card' }, h('p', {}, 'No practice attempts yet. Each submitted challenge gets a correction and answer key right below it.'), link('#/', 'Start on the dashboard', 'btn'));
    const wrong = attempted.filter((q) => isIncorrectAttempt(q, lastAttempt(store.state, q.id)));
    return h('div', {},
      h('section', { class: 'card' }, h('h2', {}, 'Practice attempts'), h('p', {}, `${attempted.length} attempted, ${wrong.length} to retry.`),
        h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Question', 'Module', 'Last score', 'Attempts', ''].map((t) => h('th', {}, t)))),
          h('tbody', {}, attempted.map((q) => { const a = lastAttempt(store.state, q.id); return h('tr', {}, h('td', {}, q.title), h('td', {}, MODULE_BY_ID[q.module].title), h('td', {}, `${pct(a.final)}${a.hints ? ` (${a.hints} hint${a.hints > 1 ? 's' : ''})` : ''}`), h('td', { class: 'num' }, String(store.state.attempts[q.id].length)), h('td', {}, link(`#/practice?q=${q.id}`, isIncorrectAttempt(q, a) ? 'Retry' : 'Review', 'btn tiny'))); }))))));
  }

  function draw() {
    picker.replaceChildren(...[['mock', `Final mock (${results.length})`], ['practice', 'Practice attempts']].map(([id, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), class: `tab ${tab === id ? 'on' : ''}`, onclick: () => { tab = id; draw(); } }, t)));
    body.replaceChildren(tab === 'mock' ? drawMock() : drawPractice());
  }
  root.append(picker, body);
  draw();
  return root;
}
