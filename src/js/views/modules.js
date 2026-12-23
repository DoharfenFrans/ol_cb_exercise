import { h, formatMinutes } from '../util.js';
import { MODULES, MODULE_BY_ID, NEWBIE } from '../content/index.js';
import { moduleStats } from '../progress.js';
import { md, mountQuestion, bookmarkButton } from '../ui/question.js';
import { codeBlock } from '../md.js';
import { progressBar, pageHeader, ext, link } from '../ui/common.js';
import { toast } from '../ui/modal.js';

function newbieBox(lessonId) {
  const n = NEWBIE[lessonId];
  if (!n) return null;
  return h('section', { class: 'newbie', 'aria-label': 'Plain-language start' },
    h('h4', {}, 'New to this? Start here'),
    md(n.plain),
    h('details', {}, h('summary', {}, `Plain-language terms (${n.terms.length})`),
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Term'), h('th', {}, 'In plain words'))),
        h('tbody', {}, n.terms.map(([t, d]) => h('tr', {}, h('td', {}, h('strong', {}, t)), h('td', {}, d))))))));
}

export function dayView(ctx, day) {
  const { store } = ctx;
  const mods = MODULES.filter((m) => m.day === day);
  const root = h('div', {});
  root.appendChild(pageHeader(day === 1 ? 'Day 1: Foundations' : 'Day 2: Operations',
    day === 1 ? 'Infrastructure, Linux troubleshooting, Bash and SQL/T-SQL.' : 'Kubernetes, incident investigation, written communication and spoken explanation.'));
  mods.forEach((m) => {
    const s = moduleStats(store.state, m);
    root.appendChild(h('section', { class: 'card' },
      h('div', { class: 'cardhead' }, h('h2', {}, h('a', { href: `#/module/${m.id}` }, m.title)), h('span', { class: 'muted' }, `${m.minutes} min · ${m.difficulty}`)),
      h('p', {}, m.short),
      h('ul', { class: 'compact' }, m.objectives.map((o) => h('li', {}, o))),
      progressBar(s.total ? s.done / s.total : 0, `${m.title} progress`),
      h('div', { class: 'actions' }, link(`#/module/${m.id}`, s.attempted ? 'Continue' : 'Start module', 'btn primary'), h('span', { class: 'muted small' }, `${s.done}/${s.total} challenges · ${s.understood ? 'understood ✓' : s.revisit ? 'marked for revisit' : 'not marked yet'}`))));
  });
  if (day === 2) {
    root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Later in Day 2'), h('p', {}, 'After the modules: a mixed advanced drill, the timed final mock (105 minutes) and the review of corrections.'),
      h('div', { class: 'actions' }, link('#/practice?drill=day2', 'Mixed advanced drill', 'btn'), link('#/mock', 'Final mock assessment', 'btn primary'), link('#/results', 'Results & answer key', 'btn'))));
  } else {
    root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'After the modules'), h('p', {}, 'Run the mixed MCQ drill for infrastructure and databases, then retry what you got wrong and write a personal weak-area note.'),
      h('div', { class: 'actions' }, link('#/practice?drill=day1', 'Mixed MCQ drill', 'btn'), link('#/practice?filter=incorrect', 'Retry incorrect', 'btn'))));
  }
  return root;
}

export function moduleView(ctx, id, params) {
  const { store } = ctx;
  const m = MODULE_BY_ID[id];
  if (!m) return h('div', { class: 'card' }, h('h1', {}, 'Module not found'), link('#/', 'Back to the dashboard', 'btn'));
  const root = h('div', {});
  const statusBox = h('div', { class: 'modstatus' });
  const paintStatus = () => {
    const ms = store.state.modules[m.id] || {};
    const conf = h('select', { 'aria-label': 'Confidence rating', id: 'conf' }, [1, 2, 3, 4, 5].map((n) => h('option', { value: String(n), selected: (ms.confidence || 3) === n }, `${n} - ${['not confident', 'shaky', 'okay', 'good', 'very confident'][n - 1]}`)));
    statusBox.replaceChildren(
      h('label', { for: 'conf', class: 'small' }, 'Confidence: '), conf,
      h('button', { type: 'button', class: 'btn primary', onclick: () => { store.markUnderstood(m.id, Number(conf.value)); toast('Marked as understood'); paintStatus(); } }, ms.done ? '✓ Understood (update rating)' : 'Mark as understood'),
      h('button', { type: 'button', class: 'btn', onclick: () => { store.markRevisit(m.id); toast('Marked to revisit'); paintStatus(); } }, ms.revisit ? 'Marked to revisit' : 'Revisit later'));
  };
  paintStatus();
  root.appendChild(pageHeader(m.title, `Day ${m.day} · about ${m.minutes} min · ${m.difficulty}`, statusBox));

  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Learning objectives'), h('ul', {}, m.objectives.map((o) => h('li', {}, o))), h('p', { class: 'muted small' }, 'Each lesson starts with a plain-language summary, then the full technical notes. Unsure of a word? ', link('#/glossary', 'Open the glossary', ''), ' or the ', link('#/commands', 'command dictionary', ''), '.')));

  const lessons = h('section', { class: 'card' }, h('h2', {}, 'Concept notes'),
    h('p', { class: 'muted small' }, `About ${m.lessons.reduce((s, l) => s + l.minutes, 0)} minutes of reading. Expand each topic.`));
  m.lessons.forEach((l, i) => {
    const open = params.lesson ? params.lesson === l.id : i === 0;
    const d = h('details', { class: 'lesson', id: `lesson-${l.id}`, open },
      h('summary', {}, h('span', {}, l.title), h('span', { class: 'muted small' }, ` ${l.minutes} min`)),
      newbieBox(l.id),
      h('h4', { class: 'techhead' }, 'Full technical notes'),
      md(l.md),
      l.deep ? h('details', { class: 'deep' }, h('summary', {}, 'Deeper notes'), md(l.deep)) : null,
      h('div', { class: 'actions' }, bookmarkButton(store, l.id, 'Bookmark lesson')),
      (() => {
        const key = `l:${l.id}`;
        const ta = h('textarea', { class: 'prose note', rows: 3, placeholder: 'Personal note...', 'aria-label': `Note for ${l.title}` }, (store.state.notes[key] || {}).text || '');
        ta.addEventListener('input', () => store.setNote(key, ta.value));
        return h('details', {}, h('summary', {}, 'My note'), ta);
      })());
    lessons.appendChild(d);
  });
  root.appendChild(lessons);

  if (m.commands.length) {
    root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Key commands and syntax'), h('p', { class: 'muted small' }, 'Examples are read-only or use fictional names. They are not executed by this app. ', link('#/commands', 'Full option explanations: Command Dictionary', '')),
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Command'), h('th', {}, 'What it shows or does'))),
        h('tbody', {}, m.commands.map((c) => h('tr', {}, h('td', { html: codeBlock(c.cmd, c.lang) }), h('td', {}, c.explain))))))));
  }
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, m.checklist.title), h('ol', {}, m.checklist.steps.map((s) => h('li', {}, s)))));

  const chal = h('section', { class: 'card', id: 'challenges' }, h('h2', {}, `Challenges (${m.challenges.length})`),
    h('p', { class: 'muted small' }, 'Foundational, practical and advanced. Answer keys stay hidden until you submit or choose to open them.'),
    ['incident', 'comms', 'k8s', 'sql', 'infra'].includes(m.id) ? h('p', { class: 'small' }, 'Written answers: ', link('#/templates', 'open the Answer Templates cheat sheet', 'btn tiny')) : null);
  m.challenges.forEach((q) => chal.appendChild(mountQuestion(q, { store, onChange: () => { /* progress stored */ } })));
  root.appendChild(chal);

  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Reference links'), h('ul', {}, m.refs.map((r) => h('li', {}, ext(r.url, r.label))))));
  const idx = MODULES.findIndex((x) => x.id === m.id);
  root.appendChild(h('nav', { class: 'pager' }, idx > 0 ? link(`#/module/${MODULES[idx - 1].id}`, `← ${MODULES[idx - 1].title}`, 'btn') : h('span'), idx < MODULES.length - 1 ? link(`#/module/${MODULES[idx + 1].id}`, `${MODULES[idx + 1].title} →`, 'btn') : link('#/mock', 'Final mock →', 'btn primary')));

  if (params.lesson) setTimeout(() => { const el = document.getElementById(`lesson-${params.lesson}`); if (el) el.scrollIntoView({ block: 'start' }); }, 30);
  return root;
}
