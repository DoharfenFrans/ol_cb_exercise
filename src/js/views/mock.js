import { h, formatClock, pct } from '../util.js';
import { MOCK, KEY_MODULES, MODULE_BY_ID } from '../content/index.js';
import { createMockController, allMockQuestions, SECTION_WEIGHTS } from '../mock.js';
import { remainingMs, sessionStatus } from '../timer.js';
import { isAnswered } from '../scoring.js';
import { keyModulesStatus } from '../progress.js';
import { md, buildInput, defaultAnswer, KIND_LABEL } from '../ui/question.js';
import { confirmDialog, toast } from '../ui/modal.js';
import { pageHeader, link } from '../ui/common.js';

export function mockView(ctx) {
  const { store } = ctx;
  const ctl = createMockController(store, MOCK);
  const root = h('div', {});
  const questions = allMockQuestions(MOCK);
  let qIndex = 0;
  let timerId = null;

  const finish = (result) => {
    clearInterval(timerId);
    location.hash = `#/results?id=${encodeURIComponent(result.id)}`;
  };

  // A session that ran past its deadline while the app was closed is submitted and locked now.
  const lateResult = ctl.resolveOnLoad(Date.now());
  if (lateResult) {
    toast('The mock deadline passed while the app was closed. It was auto-submitted.', 'warn');
    setTimeout(() => finish(lateResult), 0);
    root.appendChild(h('div', { class: 'card' }, h('p', {}, 'Mock auto-submitted. Opening results...')));
    return root;
  }

  function intro() {
    const keys = keyModulesStatus(store.state);
    const sections = h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Section', 'Content', 'Points'].map((t) => h('th', {}, t)))),
      h('tbody', {}, MOCK.sections.map((s) => h('tr', {}, h('td', {}, s.title), h('td', {}, `${s.blurb} (${s.questions.length} item${s.questions.length > 1 ? 's' : ''})`), h('td', { class: 'num' }, String(SECTION_WEIGHTS[s.id])))))));
    const last = store.state.mock.results[0];
    root.replaceChildren(...[
      pageHeader('Final Mock Assessment', 'A 105-minute single-sitting practice simulation in the structure of the recruiter email.'),
      h('div', { class: 'notice warn' }, h('strong', {}, 'The real assessment requires a computer and a webcam or microphone. '), 'This mock is a local practice tool. Do it on a computer with a full keyboard. You can study on a phone, but not sit this mock there.'),
      !keys.complete ? h('div', { class: 'notice warn' }, h('strong', {}, 'Key modules are incomplete. '), `Recommended first: ${keys.missing.map((id) => MODULE_BY_ID[id].title).join(', ')}. You may still start.`) : null,
      h('section', { class: 'card' }, h('h2', {}, 'Structure and scoring (100 points)'), sections,
        h('ul', {}, [
          'The timer cannot be paused once started. It runs on wall-clock time, so refreshing, switching tabs or closing the app does not stop it.',
          'Work on your own, as in the real assessment: the platform records pasting, tab changes and AI usage. This practice mock counts tab switches and paste events so you can train without them (the counts are shown in your results and never change the score). Looking up documentation is allowed, but the reasoning and the code must be yours.',
          'No hints, correctness or solutions appear during the mock. Everything is shown after you submit.',
          'Answers autosave locally. You can flag questions for review and see which are unanswered.',
          'You can submit early. At zero the mock is auto-submitted and locked, also if it expires while the app is closed.',
        ].map((t) => h('li', {}, t)))),
      h('section', { class: 'card' }, h('h2', {}, 'Limits of this simulation'),
        h('ul', {}, [
          'No real Bash shell, SQL Server instance or Kubernetes cluster is used. Code and written answers are checked against transparent rubrics and fixed test fixtures, which are an estimate and not execution.',
          'Spoken explanation: you type a transcript and self-review it. No audio is recorded or evaluated.',
          'Scores are local estimates. They do not predict the employer\'s actual result. The 12 MCQs are a practice design choice because the real number is not disclosed.',
        ].map((t) => h('li', {}, t)))),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn primary big', onclick: async () => {
          const ok = await confirmDialog({ title: 'Start the 105-minute mock?', confirmText: 'Start now', body: h('div', {}, h('p', {}, 'The timer starts immediately and cannot be paused. It keeps running if you refresh or close the app.'), h('p', {}, 'Make sure you have about 105 uninterrupted minutes and a computer with a keyboard.')) });
          if (!ok) return;
          const r = ctl.start();
          if (!r.ok) { toast(r.error, 'warn'); return; }
          qIndex = 0; run();
        } }, 'Start the mock'),
        last ? link('#/results', 'See previous results', 'btn') : null)].filter(Boolean));
  }

  function run() {
    clearInterval(timerId);
    const clock = h('div', { class: 'mockclock', role: 'timer', 'aria-label': 'Time remaining' });
    const clockLive = h('span', { class: 'sr', 'aria-live': 'polite' });
    const nav = h('nav', { class: 'mocknav', 'aria-label': 'Mock questions' });
    const stage = h('div', { class: 'mockstage' });
    const summary = h('div', { class: 'small muted' });
    let lastAnnounce = -1;

    const tick = () => {
      const s = ctl.session;
      if (!s) { clearInterval(timerId); return; }
      const now = Date.now();
      if (sessionStatus(s, now) === 'expired') {
        const r = ctl.submit(now, true);
        toast('Time is up. The mock was submitted automatically.', 'warn');
        if (r) finish(r);
        return;
      }
      const rem = remainingMs(s, now);
      clock.textContent = formatClock(rem);
      clock.className = `mockclock ${rem < 5 * 60000 ? 'crit' : rem < 15 * 60000 ? 'warn' : ''}`;
      const mins = Math.ceil(rem / 60000);
      if ([60, 30, 15, 10, 5, 1].includes(mins) && mins !== lastAnnounce) { lastAnnounce = mins; clockLive.textContent = `${mins} minutes remaining`; }
    };
    // Re-sync immediately when the tab becomes visible again (timers can be throttled in background tabs).
    const onVis = () => { if (document.hidden) ctl.noteEvent('tabSwitches'); else tick(); };
    document.addEventListener('visibilitychange', onVis);
    ctx.onLeave(() => { clearInterval(timerId); document.removeEventListener('visibilitychange', onVis); });

    stage.addEventListener('paste', () => { ctl.noteEvent('pastes'); });
    function drawNav() {
      const s = ctl.session;
      nav.replaceChildren(...MOCK.sections.map((sec) => h('div', { class: 'navsec' }, h('div', { class: 'navtitle small' }, sec.title.split('.')[0] + '.', ' ', sec.title.slice(3)),
        h('div', { class: 'navbtns' }, sec.questions.map((q) => {
          const idx = questions.indexOf(q);
          const answered = isAnswered(q, s.answers[q.id]);
          const label = sec.questions.length > 1 ? String(sec.questions.indexOf(q) + 1) : sec.id;
          return h('button', { type: 'button', class: `qbtn ${idx === qIndex ? 'cur' : ''} ${answered ? 'ans' : 'unans'} ${s.flags[q.id] ? 'flag' : ''}`, 'aria-label': `${sec.title} question ${sec.questions.indexOf(q) + 1}: ${answered ? 'answered' : 'unanswered'}${s.flags[q.id] ? ', flagged' : ''}`, 'aria-current': idx === qIndex ? 'true' : null,
            onclick: () => { qIndex = idx; drawStage(); drawNav(); } }, label, s.flags[q.id] ? h('span', { class: 'flagmark' }, '⚑') : null);
        })))));
      const un = ctl.unansweredCount();
      const fl = Object.keys(s.flags).length;
      summary.textContent = `${questions.length - un}/${questions.length} answered · ${un} unanswered · ${fl} flagged`;
    }

    function drawStage() {
      const s = ctl.session;
      const q = questions[qIndex];
      const sec = MOCK.sections.find((x) => x.questions.includes(q));
      let ans = defaultAnswer(q, s.answers[q.id]);
      const input = buildInput(q, ans, (v) => { ctl.setAnswer(q.id, v); drawNavSoft(); }, { selfReview: false });
      const flagBtn = h('button', { type: 'button', class: 'btn', 'aria-pressed': String(!!s.flags[q.id]), onclick: () => { ctl.toggleFlag(q.id); drawStage(); drawNav(); } }, s.flags[q.id] ? '⚑ Flagged for review' : '⚐ Flag for review');
      stage.replaceChildren(...[
        h('div', { class: 'qmeta' }, h('span', { class: 'pill' }, sec.title), h('span', { class: 'pill' }, KIND_LABEL[q.kind]), h('span', { class: 'muted small' }, `Question ${qIndex + 1} of ${questions.length} · worth ${Math.round((SECTION_WEIGHTS[sec.id] / sec.questions.length) * 10) / 10} pts`)),
        h('h2', {}, q.title), md(q.prompt, 'prompt'), input,
        q.kind === 'spoken' ? h('p', { class: 'muted small' }, 'You will self-review this answer against the rubric after you submit the mock.') : null,
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn', disabled: qIndex === 0, onclick: () => { qIndex--; drawStage(); drawNav(); } }, '← Previous'),
          flagBtn,
          h('button', { type: 'button', class: 'btn', disabled: qIndex === questions.length - 1, onclick: () => { qIndex++; drawStage(); drawNav(); } }, 'Next →')),
        h('p', { class: 'muted small' }, 'Answers are saved automatically on this device.')].filter(Boolean));
    }
    const drawNavSoft = () => { const btn = nav.querySelectorAll('.qbtn')[qIndex]; const q = questions[qIndex]; if (btn) { const a = isAnswered(q, ctl.session.answers[q.id]); btn.classList.toggle('ans', a); btn.classList.toggle('unans', !a); } const un = ctl.unansweredCount(); summary.textContent = `${questions.length - un}/${questions.length} answered · ${un} unanswered · ${Object.keys(ctl.session.flags).length} flagged`; };

    const submitBtn = h('button', { type: 'button', class: 'btn danger', onclick: async () => {
      const un = ctl.unansweredCount();
      const fl = Object.keys(ctl.session.flags).length;
      const ok = await confirmDialog({ title: 'Submit the mock now?', danger: true, confirmText: 'Submit and see results', body: h('div', {}, h('p', {}, `${un} unanswered and ${fl} flagged question(s). You cannot change answers after submitting.`), h('p', {}, `Time remaining: ${formatClock(remainingMs(ctl.session, Date.now()))}`)) });
      if (!ok) return;
      const r = ctl.submit(Date.now(), false);
      if (r) finish(r);
    } }, 'Submit mock');

    root.replaceChildren(
      h('div', { class: 'mockbar' }, h('div', {}, h('strong', {}, 'Final mock'), ' ', h('span', { class: 'muted small' }, 'Solutions and hints are hidden until you submit. Work on your own: no pasting, no tab changes, no AI.')), h('div', { class: 'mockright' }, clock, clockLive, submitBtn)),
      h('div', { class: 'mocklayout' }, h('aside', {}, nav, summary), stage));
    drawNav(); drawStage(); tick();
    timerId = setInterval(tick, 500);
  }

  if (ctl.session) run(); else intro();
  return root;
}
