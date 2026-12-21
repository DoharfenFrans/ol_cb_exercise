import { h, pct } from '../util.js';
import { MODULES, MODULE_BY_ID, ALL_QUESTIONS, DRILLS } from '../content/index.js';
import { filterQuestions, questionStatus, lastAttempt } from '../progress.js';
import { mountQuestion, KIND_LABEL } from '../ui/question.js';
import { pageHeader, link } from '../ui/common.js';
import { formatClock } from '../util.js';

function select(label, id, options, value, onchange) {
  const s = h('select', { id, 'aria-label': label }, options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
  s.addEventListener('change', () => onchange(s.value));
  return h('label', { class: 'filter', for: id }, h('span', { class: 'small muted' }, label), s);
}

const STATUS_LABEL = { new: 'New', retry: 'To retry', done: 'Done', revealed: 'Key opened' };

export function practiceView(ctx, params) {
  const { store } = ctx;
  const f = { module: '', level: '', kind: '', status: '', search: '', drill: '' };
  if (params.drill && DRILLS[params.drill]) f.drill = params.drill;
  if (params.filter === 'incorrect') f.status = 'incorrect';
  if (params.module) f.module = params.module;
  let tab = params.tab === 'flash' ? 'flash' : 'questions';
  let openId = params.q || '';
  const root = h('div', {});
  root.appendChild(pageHeader('Practice Arena', 'Filter by topic and difficulty, retry what you missed, or flip through quick-review cards.'));
  const body = h('div', {});
  const tabs = h('div', { class: 'tabs', role: 'tablist' });

  const drillCfg = () => (f.drill ? DRILLS[f.drill] : null);
  const list = () => {
    const d = drillCfg();
    let qs = filterQuestions(store.state, {
      modules: d ? d.modules : f.module ? [f.module] : [], levels: d && d.levels ? d.levels : f.level ? [f.level] : [],
      kinds: d && d.kinds ? d.kinds : f.kind ? [f.kind] : [], status: f.status, search: f.search,
    });
    return qs;
  };

  function drawTabs() {
    tabs.replaceChildren(...[['questions', 'Questions'], ['flash', 'Flash review']].map(([id, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), class: `tab ${tab === id ? 'on' : ''}`, onclick: () => { tab = id; draw(); } }, t)));
  }

  function drillTimer(d) {
    let left = (f.drill === 'day1' ? 45 : 45) * 60 * 1000, end = null, id = null;
    const out = h('span', { class: 'clock small', 'aria-live': 'off' }, formatClock(left));
    const btn = h('button', { type: 'button', class: 'btn tiny' }, 'Start 45-minute drill timer');
    const tick = () => { left = Math.max(0, end - Date.now()); out.textContent = formatClock(left); if (left === 0) { clearInterval(id); btn.textContent = 'Time is up. Restart'; end = null; } };
    btn.addEventListener('click', () => { clearInterval(id); end = Date.now() + 45 * 60 * 1000; id = setInterval(tick, 1000); tick(); btn.textContent = 'Restart timer'; });
    ctx.onLeave(() => clearInterval(id));
    return h('div', { class: 'drillbar' }, h('strong', {}, d.title), ' ', out, ' ', btn, ' ', link('#/practice', 'Leave drill', 'btn tiny'));
  }

  function drawQuestions() {
    const d = drillCfg();
    const qs = list();
    const wrap = h('div', {});
    if (d) wrap.appendChild(drillTimer(d));
    if (!d) {
      wrap.appendChild(h('div', { class: 'filters' },
        select('Topic', 'f-mod', [['', 'All topics'], ...MODULES.map((m) => [m.id, m.title])], f.module, (v) => { f.module = v; draw(); }),
        select('Difficulty', 'f-lvl', [['', 'All'], ['foundational', 'Foundational'], ['practical', 'Practical'], ['advanced', 'Advanced']], f.level, (v) => { f.level = v; draw(); }),
        select('Type', 'f-kind', [['', 'All'], ...Object.entries(KIND_LABEL)], f.kind, (v) => { f.kind = v; draw(); }),
        select('Status', 'f-status', [['', 'All'], ['new', 'Not attempted'], ['incorrect', 'Incorrect / to retry'], ['done', 'Completed'], ['bookmarked', 'Bookmarked']], f.status, (v) => { f.status = v; draw(); }),
        (() => { const i = h('input', { type: 'search', id: 'f-search', placeholder: 'Search title or topic', value: f.search, 'aria-label': 'Search questions' }); i.addEventListener('input', () => { f.search = i.value; drawList(); }); return h('label', { class: 'filter', for: 'f-search' }, h('span', { class: 'small muted' }, 'Search'), i); })()));
    }
    const listBox = h('div', { class: 'qlist' });
    const holder = h('div', { class: 'qopen' });
    function drawList() {
      const cur = list();
      listBox.replaceChildren(h('p', { class: 'muted small' }, `${cur.length} question${cur.length === 1 ? '' : 's'}`),
        ...cur.map((q) => {
          const s = questionStatus(store.state, q);
          const la = lastAttempt(store.state, q.id);
          return h('button', { type: 'button', class: `qrow ${openId === q.id ? 'on' : ''}`, onclick: () => { openId = q.id; drawList(); showOpen(); } },
            h('span', { class: `dot s-${s}`, 'aria-hidden': 'true' }), h('span', { class: 'qt' }, q.title, h('span', { class: 'small muted' }, ` ${MODULE_BY_ID[q.module].title} · ${q.level} · ${KIND_LABEL[q.kind]}`)),
            h('span', { class: 'small muted' }, la ? pct(la.final) : STATUS_LABEL[s]), store.state.bookmarks[q.id] ? h('span', { 'aria-label': 'bookmarked' }, '★') : null);
        }));
      if (!cur.length) listBox.appendChild(h('p', { class: 'muted' }, f.status === 'incorrect' ? 'Nothing to retry. Attempt some challenges first, or you have answered everything well.' : 'No questions match these filters.'));
    }
    function showOpen() {
      const q = ALL_QUESTIONS.find((x) => x.id === openId);
      holder.replaceChildren(q ? mountQuestion(q, { store, onChange: drawList }) : h('p', { class: 'muted' }, 'Select a question from the list.'));
      if (q) holder.scrollIntoView({ block: 'nearest' });
    }
    drawList(); showOpen();
    wrap.appendChild(h('div', { class: 'split' }, listBox, holder));
    return wrap;
  }

  function drawFlash() {
    const qs = ALL_QUESTIONS.filter((q) => (!f.module || q.module === f.module) && (!f.level || q.level === f.level));
    let i = 0; let flipped = false;
    const card = h('div', { class: 'flash', tabindex: '0', role: 'button', 'aria-label': 'Flip card' });
    const info = h('div', { class: 'small muted' });
    const draw1 = () => {
      const q = qs[i];
      if (!q) { card.textContent = 'No cards for this filter.'; return; }
      info.textContent = `Card ${i + 1} of ${qs.length} · ${MODULE_BY_ID[q.module].title} · ${q.level}`;
      card.replaceChildren(flipped
        ? h('div', {}, h('div', { class: 'small muted' }, 'Interview-style answer'), h('p', { html: q.interview.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]) }), h('div', { class: 'small muted' }, `Common mistake: ${q.mistakes.split('\n')[0]}`))
        : h('div', {}, h('div', { class: 'small muted' }, q.topic), h('h3', {}, q.title), h('p', { class: 'muted small' }, 'Say your answer out loud, then flip.')));
    };
    const flip = () => { flipped = !flipped; draw1(); };
    card.addEventListener('click', flip);
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    const go = (d) => { i = (i + d + qs.length) % qs.length; flipped = false; draw1(); };
    draw1();
    return h('div', {},
      h('div', { class: 'filters' }, select('Topic', 'fl-mod', [['', 'All topics'], ...MODULES.map((m) => [m.id, m.title])], f.module, (v) => { f.module = v; draw(); }),
        select('Difficulty', 'fl-lvl', [['', 'All'], ['foundational', 'Foundational'], ['practical', 'Practical'], ['advanced', 'Advanced']], f.level, (v) => { f.level = v; draw(); })),
      info, card,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn', onclick: () => go(-1) }, '← Previous'), h('button', { type: 'button', class: 'btn primary', onclick: flip }, 'Flip'), h('button', { type: 'button', class: 'btn', onclick: () => go(1) }, 'Next →'),
        h('button', { type: 'button', class: 'btn', onclick: () => { i = Math.floor(Math.random() * qs.length); flipped = false; draw1(); } }, 'Random')));
  }

  function draw() { drawTabs(); body.replaceChildren(tab === 'flash' ? drawFlash() : drawQuestions()); }
  root.appendChild(tabs); root.appendChild(body);
  root.appendChild(h('div', { class: 'quick' }, link('#/practice?drill=day1', 'Day 1 MCQ drill', 'btn tiny'), link('#/practice?drill=day2', 'Day 2 advanced drill', 'btn tiny'), link('#/practice?filter=incorrect', 'Retry incorrect', 'btn tiny')));
  draw();
  return root;
}
