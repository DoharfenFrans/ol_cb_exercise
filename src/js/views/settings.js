import { h, formatMinutes } from '../util.js';
import { pageHeader } from '../ui/common.js';
import { confirmDialog, toast } from '../ui/modal.js';
import { QUESTION_BY_ID, LESSON_INDEX } from '../content/index.js';
import { studyTotals } from '../progress.js';

export function settingsView(ctx) {
  const { store } = ctx;
  const root = h('div', {});
  root.appendChild(pageHeader('Settings & Data', 'Everything is stored in this browser (localStorage). Nothing is sent anywhere.'));

  const theme = h('select', { id: 'theme', 'aria-label': 'Theme' }, [['auto', 'Match system'], ['dark', 'Dark'], ['light', 'Light']].map(([v, t]) => h('option', { value: v, selected: store.state.prefs.theme === v }, t)));
  theme.addEventListener('change', () => { store.setPref('theme', theme.value); ctx.applyTheme(); });
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Appearance'), h('label', { for: 'theme' }, 'Theme: '), theme));

  const t = studyTotals(store.state);
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Study time'), h('p', {}, `Today ${formatMinutes(t.today)}, total ${formatMinutes(t.total)}. Only counted while the tab is visible and you are active.`)));

  const file = h('input', { type: 'file', accept: 'application/json,.json', id: 'importfile', class: 'sr' });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    const text = await f.text();
    const ok = await confirmDialog({ title: 'Import progress?', body: 'This replaces ALL current progress on this device with the file contents.', confirmText: 'Replace my progress', danger: true });
    file.value = '';
    if (!ok) return;
    const r = store.importJSON(text);
    if (r.ok) { ctx.applyTheme(); toast('Progress imported'); } else toast(r.error, 'error');
  });
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Export / import progress'), h('p', {}, 'Export a JSON backup of module status, answers, attempts, bookmarks, notes and mock results.'),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => {
        const blob = new Blob([store.exportJSON()], { type: 'application/json' });
        const a = h('a', { href: URL.createObjectURL(blob), download: `exercise-progress-${new Date().toISOString().slice(0, 10)}.json` });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast('Export downloaded');
      } }, 'Export progress (JSON)'),
      h('label', { class: 'btn', for: 'importfile', tabindex: '0', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } } }, 'Import progress (JSON)'), file)));

  const bm = Object.keys(store.state.bookmarks);
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, `Bookmarks (${bm.length})`), bm.length ? h('ul', {}, bm.map((k) => {
    const q = QUESTION_BY_ID[k]; const l = LESSON_INDEX[k];
    if (q) return h('li', {}, h('a', { href: `#/practice?q=${q.id}` }, q.title), ' ', h('span', { class: 'muted small' }, 'question'));
    if (l) return h('li', {}, h('a', { href: `#/module/${l.module}?lesson=${encodeURIComponent(k)}` }, l.lesson.title), ' ', h('span', { class: 'muted small' }, 'lesson'));
    return null;
  })) : h('p', { class: 'muted' }, 'No bookmarks yet. Use the star on a lesson or question.')));

  const notes = Object.entries(store.state.notes);
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, `Personal notes (${notes.length})`), notes.length ? h('ul', {}, notes.map(([k, n]) => {
    const [kind, id] = [k.slice(0, 1), k.slice(2)];
    const title = kind === 'q' ? (QUESTION_BY_ID[id] || {}).title : (LESSON_INDEX[id] ? LESSON_INDEX[id].lesson.title : id);
    return h('li', {}, h('strong', {}, title || k), h('div', { class: 'refText small' }, n.text));
  })) : h('p', { class: 'muted' }, 'No notes yet.')));

  root.appendChild(h('section', { class: 'card danger-zone' }, h('h2', {}, 'Reset progress'), h('p', {}, 'Deletes all progress, answers, notes, bookmarks and mock results from this browser. Export first if you want a backup.'),
    h('button', { type: 'button', class: 'btn danger', onclick: async () => {
      const ok = await confirmDialog({ title: 'Reset all progress?', danger: true, confirmText: 'Delete everything', body: 'This cannot be undone. An active mock session will be lost as well.' });
      if (ok) { store.reset(); ctx.applyTheme(); toast('Progress reset'); }
    } }, 'Reset all progress')));

  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'About and limits'), h('ul', {}, [
    'Exercise runs fully offline. No account, analytics, telemetry or AI service.',
    'Bash, SQL Server and Kubernetes are not executed. Code is checked with transparent pattern rubrics and fixed fixtures.',
    'SQL Server-specific syntax (TOP, GETDATE, ISNULL, TRY...CATCH, GO) is assessed conceptually because no SQL Server engine is bundled.',
    'Spoken practice is a typed transcript plus self-review. No audio is recorded or uploaded.',
    'Local scores are estimates and do not predict the employer\'s actual result.',
    store.persistent ? 'Storage status: saving to localStorage.' : 'Storage status: localStorage is unavailable (private mode?), so progress is lost on close. Use Export.',
  ].map((t) => h('li', {}, t)))));
  return root;
}
