import { h } from '../util.js';

/** Accessible confirm dialog. Resolves true/false. */
export function confirmDialog({ title, body, confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement;
    const done = (v) => { overlay.remove(); document.removeEventListener('keydown', onKey); if (prevFocus && prevFocus.focus) prevFocus.focus(); resolve(v); };
    const ok = h('button', { type: 'button', class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => done(true) }, confirmText);
    const cancel = h('button', { type: 'button', class: 'btn', onclick: () => done(false) }, cancelText);
    const overlay = h('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay) done(false); } },
      h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('h2', {}, title),
        h('div', { class: 'modalbody' }, body),
        h('div', { class: 'modalactions' }, cancel, ok)));
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    (danger ? cancel : ok).focus();
  });
}

let toastTimer;
export function toast(msg, kind = 'info') {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(el); }
  el.className = `toast show ${kind}`;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3500);
}
