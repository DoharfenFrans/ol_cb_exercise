import { h, pct, formatMinutes } from '../util.js';
import { MODULES, PLAN, MODULE_BY_ID, KEY_MODULES } from '../content/index.js';
import { moduleStats, overallProgress, weakAreas, recentScores, keyModulesStatus, planBlockDone, planProgress, nextModule, studyTotals } from '../progress.js';
import { progressBar, pageHeader, stat, link } from '../ui/common.js';

export function dashboardView(ctx) {
  const { store } = ctx;
  const st = store.state;
  const ov = overallProgress(st);
  const next = nextModule(st);
  const keys = keyModulesStatus(st);
  const time = studyTotals(st);
  const root = h('div', {});
  root.appendChild(pageHeader('Dashboard', 'Two-day preparation plan for the Support Engineer Coderbyte assessment. Everything runs locally.'));

  const session = st.mock.session;
  const cont = h('section', { class: 'card hero' },
    h('div', {}, h('h2', {}, session ? 'A mock assessment is in progress' : next ? 'Continue learning' : 'All modules marked understood'),
      session ? h('p', {}, 'The timer keeps running. Return to the mock now.') : next ? h('p', {}, `Next in your plan: ${next.title} (${next.minutes} min).`) : h('p', {}, 'Retry incorrect questions, then take the final mock.')),
    h('div', { class: 'headactions' },
      session ? link('#/mock', 'Return to the mock', 'btn primary') : next ? link(`#/module/${next.id}`, `Open ${next.title}`, 'btn primary') : link('#/mock', 'Go to the final mock', 'btn primary'),
      link('#/practice?filter=incorrect', 'Retry incorrect', 'btn')));
  root.appendChild(cont);

  root.appendChild(h('div', { class: 'stats' },
    stat('Overall progress', pct(ov.overall), `${ov.doneModules}/${MODULES.length} modules understood`),
    stat('Challenges completed', `${ov.doneQ}/${ov.totalQ}`, 'scored at 100% or 70%+ for rubrics'),
    stat('Study time today', formatMinutes(time.today), `${formatMinutes(time.total)} total, active time only`),
    stat('Mock results', String(st.mock.results.length), st.mock.results.length ? `latest ${st.mock.results[0].scored.total}/100` : 'none yet')));
  root.appendChild(progressBar(ov.overall, 'Overall progress'));

  if (!keys.complete) {
    root.appendChild(h('div', { class: 'notice warn' }, h('strong', {}, 'Recommended before the final mock: '),
      `complete all learning modules. Still open: ${keys.missing.map((id) => MODULE_BY_ID[id].title).join(', ')}. You can still start the mock whenever you want.`));
  }

  PLAN.forEach((day) => {
    const pp = planProgress(st, day.day);
    const sec = h('section', { class: 'card' },
      h('div', { class: 'cardhead' }, h('h2', {}, day.title), h('span', { class: 'muted' }, `${day.hours} · ${pp.done}/${pp.total} blocks · ${formatMinutes(pp.minutes * 60)} planned`)),
      progressBar(pp.minutes ? pp.doneMinutes / pp.minutes : 0, `${day.title} progress`),
      h('ul', { class: 'plan' }, day.blocks.map((b, i) => {
        const done = planBlockDone(st, b);
        const auto = b.module && st.modules[b.module] && st.modules[b.module].done;
        const cb = h('input', { type: 'checkbox', checked: done, disabled: !!auto, id: `blk-${b.id}`, 'aria-label': `Mark ${b.title} done`, onchange: () => store.toggleChecklist(b.id) });
        const target = b.module ? `#/module/${b.module}` : b.route;
        return h('li', { class: done ? 'done' : '' },
          cb,
          h('div', { class: 'blk' },
            h('div', {}, h('span', { class: 'muted small' }, `Block ${i + 1} · ${b.minutes} min`), ' ', h('a', { href: target }, b.title)),
            h('div', { class: 'small muted' }, b.outcome)),
          b.module ? h('span', { class: 'pill' }, (() => { const s = moduleStats(st, MODULE_BY_ID[b.module]); return `${s.done}/${s.total} challenges`; })()) : null);
      })),
      h('p', { class: 'small muted' }, 'Take short breaks between blocks. The app tracks active study time but does not enforce the schedule. Blocks can be done in any order.'));
    root.appendChild(sec);
  });

  const weak = weakAreas(st);
  const recent = recentScores(st);
  root.appendChild(h('div', { class: 'grid2' },
    h('section', { class: 'card' }, h('h2', {}, 'Weak areas'),
      weak.length ? h('ul', { class: 'list' }, weak.map((w) => h('li', {}, h('a', { href: `#/module/${w.module.id}` }, w.module.title), h('div', { class: 'small muted' }, w.reasons.join(', '))))) : h('p', { class: 'muted' }, 'Nothing flagged yet. Weak areas appear after you submit challenges, rate confidence or mark a module for revisit.'),
      weak.length ? link('#/practice?filter=incorrect', 'Retry incorrect questions', 'btn') : null),
    h('section', { class: 'card' }, h('h2', {}, 'Recent scores'),
      recent.length ? h('ul', { class: 'list' }, recent.map((r) => h('li', {}, h('a', { href: `#/module/${r.module}` }, r.title), h('span', { class: 'right' }, pct(r.final)), h('div', { class: 'small muted' }, `${new Date(r.at).toLocaleString()}${r.hints ? ` · ${r.hints} hint(s)` : ''}`)))) : h('p', { class: 'muted' }, 'No scored attempts yet.'))));

  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Modules'),
    h('div', { class: 'modgrid' }, MODULES.map((m) => {
      const s = moduleStats(st, m);
      return h('a', { class: 'modcard', href: `#/module/${m.id}` },
        h('div', { class: 'small muted' }, `Day ${m.day} · ${m.minutes} min · ${m.difficulty}`), h('strong', {}, m.title), h('div', { class: 'small' }, m.short),
        progressBar(s.total ? s.done / s.total : 0, `${m.title} challenges`), h('div', { class: 'small muted' }, `${s.done}/${s.total} challenges${s.understood ? ' · understood ✓' : s.revisit ? ' · revisit' : ''}`));
    }))));
  return root;
}
