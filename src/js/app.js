import { h } from './util.js';
import { createStore } from './store.js';
import { parseHash } from './ui/common.js';
import { dashboardView } from './views/dashboard.js';
import { dayView, moduleView } from './views/modules.js';
import { practiceView } from './views/practice.js';
import { mockView } from './views/mock.js';
import { resultsView } from './views/results.js';
import { referenceView } from './views/reference.js';
import { commandsView } from './views/commands.js';
import { glossaryView } from './views/glossary.js';
import { templatesView } from './views/templates.js';
import { settingsView } from './views/settings.js';
import { remainingMs } from './timer.js';
import { getLang } from './i18n.js';
import { formatClock } from './util.js';

const store = createStore();
const app = document.getElementById('app');
const nav = document.getElementById('nav');
let leaveFns = [];

const NAV = [
  ['#/', 'Dashboard', 'home'], ['#/day/1', 'Day 1: Foundations', 'd1'], ['#/day/2', 'Day 2: Operations', 'd2'],
  ['#/practice', 'Practice Arena', 'practice'], ['#/mock', 'Final Mock Assessment', 'mock'], ['#/results', 'Results & Answer Key', 'results'],
  ['#/reference', 'Reference Library', 'reference'], ['#/commands', 'Command Dictionary', 'commands'], ['#/glossary', 'Glossary', 'glossary'], ['#/templates', 'Answer Templates', 'templates'], ['#/settings', 'Settings & Data', 'settings'],
];

function applyTheme() {
  const t = store.state.prefs.theme;
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const b = document.getElementById('themebtn');
  if (b) b.textContent = dark ? '☀ Light' : '☾ Dark';
}

const ctx = { store, applyTheme, onLeave: (fn) => leaveFns.push(fn) };

function routeKey(p) {
  const [a, b] = p;
  if (!a) return 'home';
  if (a === 'day') return b === '2' ? 'd2' : 'd1';
  if (a === 'module') return null;
  return a;
}

function render() {
  leaveFns.forEach((f) => { try { f(); } catch { /* ignore */ } });
  leaveFns = [];
  const { path, params } = parseHash();
  let view;
  const [a, b] = path;
  try {
    if (!a) view = dashboardView(ctx);
    else if (a === 'day') view = dayView(ctx, b === '2' ? 2 : 1);
    else if (a === 'module') view = moduleView(ctx, b, params);
    else if (a === 'practice') view = practiceView(ctx, params);
    else if (a === 'mock') view = mockView(ctx);
    else if (a === 'results') view = resultsView(ctx, params);
    else if (a === 'reference') view = referenceView(ctx);
    else if (a === 'commands') view = commandsView(ctx, params);
    else if (a === 'glossary') view = glossaryView(ctx, params);
    else if (a === 'templates') view = templatesView(ctx, params);
    else if (a === 'settings') view = settingsView(ctx);
    else view = h('div', { class: 'card' }, h('h1', {}, 'Page not found'), h('a', { class: 'btn', href: '#/' }, 'Back to the dashboard'));
  } catch (e) {
    console.error(e);
    view = h('div', { class: 'card' }, h('h1', {}, 'Something went wrong'), h('pre', {}, String(e && e.stack || e)), h('a', { class: 'btn', href: '#/' }, 'Back to the dashboard'));
  }
  app.replaceChildren(view);
  let key = routeKey(path);
  if (a === 'module') { const m = (store.state && b) ? b : ''; key = ['infra', 'linux', 'bash', 'sql'].includes(m) ? 'd1' : 'd2'; }
  nav.querySelectorAll('a').forEach((x) => { const on = x.dataset.key === key; x.classList.toggle('on', on); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  document.getElementById('menu').classList.remove('open');
  if (!(a === 'module' && params.lesson)) window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
  updateBadge();
}

function buildNav() {
  nav.replaceChildren(...NAV.map(([href, label, key]) => h('a', { href, 'data-key': key }, label)));
}

function updateBadge() {
  const badge = document.getElementById('mockbadge');
  const s = store.state.mock.session;
  if (!s || s.submittedAt != null) { badge.hidden = true; return; }
  badge.hidden = false;
  badge.textContent = `Mock running ${formatClock(remainingMs(s, Date.now()))}`;
}

// Copy buttons (event delegation)
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('[data-copy]');
  if (!b) return;
  const code = b.closest('.codeblock').querySelector('code').textContent;
  try { await navigator.clipboard.writeText(code); b.textContent = 'Copied'; } catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }, code); document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); b.textContent = 'Copied'; } catch { b.textContent = 'Select & copy'; }
    ta.remove();
  }
  setTimeout(() => { b.textContent = 'Copy'; }, 1500);
});

// Active study time: count seconds only while the tab is visible and the user was active in the last minute.
let lastActive = Date.now();
['pointerdown', 'keydown', 'scroll', 'input'].forEach((ev) => window.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
setInterval(() => {
  if (document.hidden || Date.now() - lastActive > 60000) return;
  store.addStudyTime(5);
}, 5000);
setInterval(updateBadge, 1000);

document.getElementById('themebtn').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  store.setPref('theme', dark ? 'light' : 'dark');
  applyTheme();
});
function paintLang() {
  const b = document.getElementById('langbtn');
  const id = getLang(store) === 'id';
  document.documentElement.lang = id ? 'id' : 'en';
  if (b) { b.textContent = id ? 'ID · EN' : 'EN · ID'; b.setAttribute('aria-label', id ? 'Bahasa materi: Indonesia. Klik untuk beralih ke English' : 'Lesson language: English. Click to switch to Indonesian'); b.setAttribute('aria-pressed', String(id)); }
}
document.getElementById('langbtn').addEventListener('click', () => {
  store.setPref('lang', getLang(store) === 'id' ? 'en' : 'id');
  paintLang();
  const lang = getLang(store);
  const { path } = parseHash();
  if (path[0] === 'mock') return; // never re-render a running mock
  const y = window.scrollY; render(); window.scrollTo(0, y);
  toastLang(lang);
});
function toastLang(lang) {
  const t = document.getElementById('toast') || h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' });
  if (!t.parentNode) document.body.appendChild(t);
  t.className = 'toast show info';
  t.textContent = lang === 'id' ? 'Materi dalam Bahasa Indonesia. Soal dan challenge tetap English.' : 'Lessons in English.';
  setTimeout(() => { t.className = 'toast'; }, 2800);
}
document.getElementById('menubtn').addEventListener('click', () => {
  const m = document.getElementById('menu'); const open = m.classList.toggle('open');
  document.getElementById('menubtn').setAttribute('aria-expanded', String(open));
});

store.subscribe(() => { /* views re-render themselves when needed */ });
window.addEventListener('hashchange', render);
window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
window.addEventListener('beforeunload', (e) => { const s = store.state.mock.session; if (s && s.submittedAt == null && remainingMs(s, Date.now()) > 0) { /* timer persists, nothing to block */ } });

// Reset/import replace state: re-render so views reflect it.
const origReset = store.reset; store.reset = () => { origReset(); render(); };
const origImport = store.importJSON; store.importJSON = (t) => { const r = origImport(t); if (r.ok) render(); return r; };

buildNav(); applyTheme(); paintLang(); render();
window.__exercise = { store };
