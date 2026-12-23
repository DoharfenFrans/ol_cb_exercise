import { h, formatMinutes } from '../util.js';
import { MODULES, MODULE_BY_ID, NEWBIE } from '../content/index.js';
import { moduleStats } from '../progress.js';
import { md, mountQuestion, bookmarkButton } from '../ui/question.js';
import { codeBlock } from '../md.js';
import { progressBar, pageHeader, ext, link } from '../ui/common.js';
import { toast } from '../ui/modal.js';
import { getLang, localLesson, localNewbie, localModule, UI } from '../i18n.js';

function newbieBox(lessonId, lang) {
  const n = localNewbie(NEWBIE[lessonId], lessonId, lang);
  if (!n) return null;
  const ui = UI[lang];
  return h('section', { class: 'newbie', 'aria-label': 'Plain-language start' },
    h('h4', {}, ui.newbie),
    md(n.plain),
    h('details', {}, h('summary', {}, `${ui.terms} (${n.terms.length})`),
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, lang === 'id' ? 'Istilah' : 'Term'), h('th', {}, lang === 'id' ? 'Dalam kata sederhana' : 'In plain words'))),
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
      h('p', {}, localModule(m, getLang(store)).short),
      h('ul', { class: 'compact' }, localModule(m, getLang(store)).objectives.map((o) => h('li', {}, o))),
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
  const lang = getLang(store);
  const ui = UI[lang];
  const isId = lang === 'id';
  const lm = localModule(m, lang);
  root.appendChild(pageHeader(m.title, isId ? `Hari ${m.day} · sekitar ${m.minutes} menit · ${m.difficulty}` : `Day ${m.day} · about ${m.minutes} min · ${m.difficulty}`, statusBox));
  if (isId) root.appendChild(h('div', { class: 'notice' }, h('strong', {}, 'Mode Bahasa Indonesia: '), 'catatan materi memakai Bahasa Indonesia, sedangkan soal, challenge, jawaban, dan kode tetap English seperti di asesmen asli. Ganti dengan tombol EN · ID di atas.'));

  root.appendChild(h('section', { class: 'card' }, h('h2', {}, ui.objectives), h('ul', {}, lm.objectives.map((o) => h('li', {}, o))),
    h('p', { class: 'muted small' }, isId ? 'Setiap lesson dimulai dengan ringkasan bahasa sederhana, lalu catatan teknis lengkap. Ada kata yang belum jelas? ' : 'Each lesson starts with a plain-language summary, then the full technical notes. Unsure of a word? ', link('#/glossary', isId ? 'Buka glosarium' : 'Open the glossary', ''), isId ? ' atau ' : ' or the ', link('#/commands', isId ? 'kamus command' : 'command dictionary', ''), '.')));

  const lessons = h('section', { class: 'card' }, h('h2', {}, ui.notes),
    h('p', { class: 'muted small' }, isId ? `Sekitar ${m.lessons.reduce((s, l) => s + l.minutes, 0)} menit membaca. Buka tiap topik.` : `About ${m.lessons.reduce((s, l) => s + l.minutes, 0)} minutes of reading. Expand each topic.`));
  m.lessons.forEach((l, i) => {
    const t = localLesson(l, lang);
    const open = params.lesson ? params.lesson === l.id : i === 0;
    const d = h('details', { class: 'lesson', id: `lesson-${l.id}`, open },
      h('summary', {}, h('span', {}, t.title), h('span', { class: 'muted small' }, isId ? ` ${l.minutes} menit` : ` ${l.minutes} min`)),
      newbieBox(l.id, lang),
      h('h4', { class: 'techhead' }, ui.technical),
      md(t.md),
      t.deep ? h('details', { class: 'deep' }, h('summary', {}, ui.deeper), md(t.deep)) : null,
      h('div', { class: 'actions' }, bookmarkButton(store, l.id, isId ? 'Bookmark lesson' : 'Bookmark lesson')),
      (() => {
        const key = `l:${l.id}`;
        const ta = h('textarea', { class: 'prose note', rows: 3, placeholder: isId ? 'Catatan pribadi...' : 'Personal note...', 'aria-label': `Note for ${l.title}` }, (store.state.notes[key] || {}).text || '');
        ta.addEventListener('input', () => store.setNote(key, ta.value));
        return h('details', {}, h('summary', {}, isId ? 'Catatanku' : 'My note'), ta);
      })());
    lessons.appendChild(d);
  });
  root.appendChild(lessons);

  if (lm.commands.length) {
    root.appendChild(h('section', { class: 'card' }, h('h2', {}, ui.commands), h('p', { class: 'muted small' }, ui.note + ' ', link('#/commands', isId ? 'Penjelasan lengkap tiap opsi: Command Dictionary' : 'Full option explanations: Command Dictionary', '')),
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Command'), h('th', {}, ui.cmdHead))),
        h('tbody', {}, lm.commands.map((c) => h('tr', {}, h('td', { html: codeBlock(c.cmd, c.lang) }), h('td', {}, c.explain))))))));
  }
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, lm.checklist.title), h('ol', {}, lm.checklist.steps.map((s) => h('li', {}, s)))));

  const chal = h('section', { class: 'card', id: 'challenges' }, h('h2', {}, `${ui.challenges} (${m.challenges.length})`),
    h('p', { class: 'muted small' }, isId ? 'Soal dan challenge tetap English, seperti di asesmen asli. Answer key tersembunyi sampai kamu submit atau memilih membukanya.' : 'Foundational, practical and advanced. Answer keys stay hidden until you submit or choose to open them.'),
    ['incident', 'comms', 'k8s', 'sql', 'infra'].includes(m.id) ? h('p', { class: 'small' }, 'Written answers: ', link('#/templates', 'open the Answer Templates cheat sheet', 'btn tiny')) : null);
  m.challenges.forEach((q) => chal.appendChild(mountQuestion(q, { store, onChange: () => { /* progress stored */ } })));
  root.appendChild(chal);

  root.appendChild(h('section', { class: 'card' }, h('h2', {}, ui.refs), h('ul', {}, m.refs.map((r) => h('li', {}, ext(r.url, r.label))))));
  const idx = MODULES.findIndex((x) => x.id === m.id);
  root.appendChild(h('nav', { class: 'pager' }, idx > 0 ? link(`#/module/${MODULES[idx - 1].id}`, `← ${MODULES[idx - 1].title}`, 'btn') : h('span'), idx < MODULES.length - 1 ? link(`#/module/${MODULES[idx + 1].id}`, `${MODULES[idx + 1].title} →`, 'btn') : link('#/mock', 'Final mock →', 'btn primary')));

  if (params.lesson) setTimeout(() => { const el = document.getElementById(`lesson-${params.lesson}`); if (el) el.scrollIntoView({ block: 'start' }); }, 30);
  return root;
}
