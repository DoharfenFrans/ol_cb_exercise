// Minimal DOM implementation, just enough to render and drive the app's views in Node tests.
class ClassList {
  constructor(el) { this.el = el; }
  _a() { return (this.el.className || '').split(/\s+/).filter(Boolean); }
  add(...c) { this.el.className = [...new Set([...this._a(), ...c])].join(' '); }
  remove(...c) { this.el.className = this._a().filter((x) => !c.includes(x)).join(' '); }
  toggle(c, f) { const has = this._a().includes(c); const want = f === undefined ? !has : f; if (want) this.add(c); else this.remove(c); return want; }
  contains(c) { return this._a().includes(c); }
}
export class Node_ {
  constructor() { this.childNodes = []; this.parentNode = null; }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.childNodes.push(c); return c; }
  append(...cs) { cs.forEach((c) => this.appendChild(typeof c === 'string' ? new Text(c) : c)); }
  removeChild(c) { const i = this.childNodes.indexOf(c); if (i >= 0) this.childNodes.splice(i, 1); c.parentNode = null; return c; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  replaceChildren(...cs) { this.childNodes.slice().forEach((c) => this.removeChild(c)); this.append(...cs); }
  after(n) { const p = this.parentNode; if (!p) return; const i = p.childNodes.indexOf(this); n.parentNode && n.parentNode.removeChild(n); n.parentNode = p; p.childNodes.splice(i + 1, 0, n); }
}
export class Text extends Node_ { constructor(t) { super(); this.data = String(t); } get textContent() { return this.data; } set textContent(v) { this.data = String(v); } }
export class Element extends Node_ {
  constructor(tag) {
    super(); this.tagName = tag.toUpperCase(); this.attributes = {}; this.className = ''; this.dataset = {}; this.style = {}; this.listeners = {};
    this.classList = new ClassList(this); this._html = null; this.checked = false; this.disabled = false; this.value = ''; this.hidden = false;
  }
  setAttribute(k, v) {
    if (k === 'class') this.className = String(v); else if (k === 'value') this.value = String(v);
    else if (k === 'checked') this.checked = true; else if (k === 'disabled') this.disabled = true;
    else if (k === 'selected') this.selected = true; else if (k === 'hidden') this.hidden = true;
    this.attributes[k] = String(v);
  }
  getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
  removeAttribute(k) { delete this.attributes[k]; }
  get id() { return this.attributes.id || ''; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  dispatch(t, extra = {}) { const ev = { type: t, target: this, preventDefault() {}, ...extra }; (this.listeners[t] || []).forEach((f) => f(ev)); return ev; }
  click() { if (this.disabled) return; if (this.tagName === 'INPUT' && (this.attributes.type === 'checkbox')) this.checked = !this.checked; if (this.tagName === 'INPUT' && this.attributes.type === 'radio') this.checked = true; this.dispatch('click'); if (this.tagName === 'INPUT') this.dispatch('change'); }
  focus() {}
  scrollIntoView() {}
  select() {}
  closest(sel) { let n = this; while (n && n.matches) { if (n.matches(sel)) return n; n = n.parentNode; } return null; }
  matches(sel) {
    return sel.split(',').some((s) => {
      s = s.trim(); if (s.startsWith('[') && s.endsWith(']')) return (s.slice(1, -1) in this.attributes);
      const m = s.match(/^([a-zA-Z0-9]*)((?:[.#][\w-]+)*)((?:\[[^\]]+\])*)$/); if (!m) return false;
      if (m[1] && this.tagName !== m[1].toUpperCase()) return false;
      for (const part of (m[2].match(/[.#][\w-]+/g) || [])) { if (part[0] === '.' ? !this.classList.contains(part.slice(1)) : this.id !== part.slice(1)) return false; }
      for (const a of (m[3].match(/\[[^\]]+\]/g) || [])) { const [k, v] = a.slice(1, -1).split('='); if (!(k in this.attributes)) return false; if (v !== undefined && this.attributes[k] !== v.replace(/["']/g, '')) return false; }
      return true;
    });
  }
  querySelectorAll(sel) { const out = []; const walk = (n) => n.childNodes.forEach((c) => { if (c.matches && c.matches(sel)) out.push(c); walk(c); }); walk(this); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  get textContent() { return this._html !== null && !this.childNodes.length ? this._html.replace(/<[^>]*>/g, '') : this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(v) { this._html = null; this.childNodes.slice().forEach((c) => this.removeChild(c)); this.appendChild(new Text(v)); }
  get innerHTML() { return this._html !== null ? this._html : this.childNodes.map((c) => (c instanceof Text ? c.data : c.outerHTML || '')).join(''); }
  set innerHTML(v) { this.childNodes.slice().forEach((c) => this.removeChild(c)); this._html = String(v); }
  get outerHTML() { return `<${this.tagName.toLowerCase()}>${this.innerHTML}</${this.tagName.toLowerCase()}>`; }
  get allText() { const t = (n) => (n instanceof Text ? n.data : (n._html !== null && !n.childNodes.length ? n._html.replace(/<[^>]*>/g, '') : n.childNodes.map(t).join(' '))); return t(this); }
}

export function installDom(storage) {
  const ls = storage || (() => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })();
  const html = new Element('html'); const body = new Element('body');
  const byId = {};
  const doc = {
    documentElement: html, body, hidden: false, activeElement: null, listeners: {},
    createElement: (t) => new Element(t), createTextNode: (t) => new Text(t),
    getElementById: (id) => { const f = (n) => { for (const c of n.childNodes) { if (c.id === id) return c; const r = c.childNodes && f(c); if (r) return r; } return null; }; return byId[id] || f(body); },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((x) => x !== f); },
    querySelectorAll: (s) => body.querySelectorAll(s), execCommand: () => true,
  };
  const win = {
    listeners: {}, addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {},
    matchMedia: () => ({ matches: true, addEventListener() {} }), scrollTo() {}, scrollY: 0,
  };
  const loc = { hash: '#/' };
  Object.assign(globalThis, { document: doc, window: win, Node: Node_, localStorage: ls, location: loc, CustomEvent: class { constructor(t) { this.type = t; } } });
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async () => {} } }, configurable: true });
  globalThis.URL = globalThis.URL; globalThis.Blob = globalThis.Blob;
  return { doc, win, loc, body, html, byId, storage: ls };
}
export function mkEl(tag, attrs = {}) { const e = new Element(tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; }
