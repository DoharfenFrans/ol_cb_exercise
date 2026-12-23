import { h } from '../util.js';
import { COMMANDS, COMMAND_TOOLS } from '../content/commands.js';
import { codeBlock } from '../md.js';
import { pageHeader } from '../ui/common.js';
import { getLang, localCommand } from '../i18n.js';

const SAFETY = { 'read-only': ['Read-only', 'ok'], 'changes state': ['Changes state', 'info'], destructive: ['Destructive: preview + approval', 'bad'] };

export function matchCommand(c, q) {
  if (!q) return true;
  const hay = [c.name, c.summary, c.tip, ...c.options.flat(), ...c.examples].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
}

export function commandsView(ctx, params = {}) {
  const f = { tool: params.tool || '', q: params.q || '', safety: '' };
  const root = h('div', {});
  root.appendChild(pageHeader('Command Dictionary', getLang(ctx.store) === 'id' ? 'Command penting dengan penjelasan tiap opsi (opsi tetap dalam English, ringkasan dan catatan dalam Indonesia). Cari berdasarkan command, opsi, atau tujuan. Contoh tidak pernah dijalankan oleh aplikasi ini.' : 'Important commands with every option explained. Search by command, option or purpose. Examples are never executed by this app.'));
  const list = h('div', { class: 'cmdlist' });
  const count = h('p', { class: 'muted small', 'aria-live': 'polite' });

  const search = h('input', { type: 'search', id: 'cmd-q', placeholder: 'Search, e.g. "previous logs", "-c", "inode", "timeout"', value: f.q, 'aria-label': 'Search commands' });
  search.addEventListener('input', () => { f.q = search.value; draw(); });
  const tool = h('select', { id: 'cmd-tool', 'aria-label': 'Tool group' }, [['', 'All groups'], ...COMMAND_TOOLS].map(([v, t]) => h('option', { value: v, selected: v === f.tool }, t)));
  tool.addEventListener('change', () => { f.tool = tool.value; draw(); });
  const safe = h('select', { id: 'cmd-safe', 'aria-label': 'Safety' }, [['', 'Any safety'], ['read-only', 'Read-only'], ['changes state', 'Changes state'], ['destructive', 'Destructive']].map(([v, t]) => h('option', { value: v }, t)));
  safe.addEventListener('change', () => { f.safety = safe.value; draw(); });
  root.appendChild(h('div', { class: 'filters' },
    h('label', { class: 'filter grow', for: 'cmd-q' }, h('span', { class: 'small muted' }, 'Search'), search),
    h('label', { class: 'filter', for: 'cmd-tool' }, h('span', { class: 'small muted' }, 'Group'), tool),
    h('label', { class: 'filter', for: 'cmd-safe' }, h('span', { class: 'small muted' }, 'Safety'), safe)));
  root.appendChild(count);
  root.appendChild(list);

  function draw() {
    const rows = COMMANDS.filter((c) => (!f.tool || c.tool === f.tool) && (!f.safety || c.safety === f.safety) && matchCommand(c, f.q));
    count.textContent = `${rows.length} of ${COMMANDS.length} commands`;
    const lang = getLang(ctx.store);
    list.replaceChildren(...(rows.length ? rows.map((raw) => {
      const c = localCommand(raw, lang);
      const [label, cls] = SAFETY[c.safety];
      return h('details', { class: 'cmd', open: !!f.q && rows.length <= 6 },
        h('summary', {}, h('code', { class: 'cmdname' }, c.name), ' ', h('span', { class: `pill ${cls}` }, label), ' ', h('span', { class: 'pill' }, (COMMAND_TOOLS.find((t) => t[0] === c.tool) || [])[1]), h('span', { class: 'muted small cmdsum' }, ` ${c.summary}`)),
        h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, lang === 'id' ? 'Opsi / sintaks' : 'Option / syntax'), h('th', {}, lang === 'id' ? 'Fungsinya (English)' : 'What it does'))),
          h('tbody', {}, c.options.map(([o, d]) => h('tr', {}, h('td', {}, h('code', {}, o)), h('td', {}, d)))))),
        c.examples.length ? h('div', {}, h('h4', {}, 'Examples'), h('div', { html: codeBlock(c.examples.join('\n'), c.tool === 'sql' ? 'sql' : 'bash') })) : null,
        c.tip ? h('p', { class: 'notice' }, h('strong', {}, lang === 'id' ? 'Perhatikan: ' : 'Watch out: '), c.tip) : null);
    }) : [h('p', { class: 'muted' }, 'No command matches. Try a shorter search term.')]));
  }
  draw();
  return root;
}
