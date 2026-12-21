import { h, pct, formatMinutes } from '../util.js';

export function progressBar(value, label) {
  const v = Math.max(0, Math.min(1, value || 0));
  return h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(v * 100)), 'aria-label': label || 'progress' },
    h('span', { style: `width:${v * 100}%` }));
}

export function pageHeader(title, sub, ...actions) {
  return h('header', { class: 'pagehead' }, h('div', {}, h('h1', {}, title), sub ? h('p', { class: 'muted' }, sub) : null), actions.length ? h('div', { class: 'headactions' }, actions) : null);
}

export function stat(label, value, sub) {
  return h('div', { class: 'stat' }, h('div', { class: 'statv' }, value), h('div', { class: 'statl' }, label), sub ? h('div', { class: 'small muted' }, sub) : null);
}

export function diffPill(d) { return h('span', { class: 'pill' }, d); }
export function link(href, text, cls = '') { return h('a', { href, class: cls }, text); }
export function ext(href, text) { return h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text, h('span', { class: 'sr' }, ' (opens in a new tab)'), ' ↗'); }

export const fmtPct = pct;
export const fmtMin = formatMinutes;

export function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  const params = Object.fromEntries(new URLSearchParams(query));
  return { path: path.split('/').filter(Boolean), params, raw };
}
