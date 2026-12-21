import { h } from '../util.js';
import { NEWBIE, LESSON_INDEX, MODULE_BY_ID } from '../content/index.js';
import { pageHeader } from '../ui/common.js';

/** Flat, de-duplicated glossary built from every lesson's plain-language terms. */
export function buildGlossary() {
  const map = new Map();
  for (const [lessonId, n] of Object.entries(NEWBIE)) {
    const info = LESSON_INDEX[lessonId];
    for (const [term, meaning] of n.terms) {
      const key = term.toLowerCase();
      if (!map.has(key)) map.set(key, { term, meaning, lessons: [] });
      map.get(key).lessons.push({ id: lessonId, module: info ? info.module : '', title: info ? info.lesson.title : lessonId });
    }
  }
  return [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
}

export function glossaryView(ctx, params = {}) {
  const all = buildGlossary();
  let q = params.q || '';
  const root = h('div', {});
  root.appendChild(pageHeader('Glossary', 'Plain-language meanings of the terms used in the lessons. Each term links back to the lesson where it appears.'));
  const input = h('input', { type: 'search', id: 'gl-q', value: q, placeholder: 'Search a term or a word in its meaning', 'aria-label': 'Search glossary' });
  const count = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const list = h('dl', { class: 'glossary' });
  input.addEventListener('input', () => { q = input.value; draw(); });
  root.append(h('label', { class: 'filter grow', for: 'gl-q' }, h('span', { class: 'small muted' }, 'Search'), input), count, list);
  function draw() {
    const rows = all.filter((e) => !q || `${e.term} ${e.meaning}`.toLowerCase().includes(q.toLowerCase()));
    count.textContent = `${rows.length} of ${all.length} terms`;
    list.replaceChildren(...rows.flatMap((e) => [
      h('dt', {}, e.term),
      h('dd', {}, e.meaning, ' ', h('span', { class: 'small muted' }, e.lessons.map((l, i) => [i ? ', ' : '', h('a', { href: `#/module/${l.module}?lesson=${encodeURIComponent(l.id)}` }, l.title)]))),
    ]));
    if (!rows.length) list.appendChild(h('p', { class: 'muted' }, 'No term matches. Try a shorter word.'));
  }
  draw();
  return root;
}
