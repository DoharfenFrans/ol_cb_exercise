import { h } from '../util.js';
import { NEWBIE, LESSON_INDEX } from '../content/index.js';
import { pageHeader } from '../ui/common.js';
import { getLang, localNewbie, localLesson } from '../i18n.js';

/** Flat, de-duplicated glossary built from every lesson's plain-language terms. */
export function buildGlossary(lang = 'en') {
  const map = new Map();
  for (const [lessonId, base] of Object.entries(NEWBIE)) {
    const n = localNewbie(base, lessonId, lang);
    const info = LESSON_INDEX[lessonId];
    for (const [term, meaning] of n.terms) {
      const key = term.toLowerCase();
      if (!map.has(key)) map.set(key, { term, meaning, lessons: [] });
      map.get(key).lessons.push({ id: lessonId, module: info ? info.module : '', title: info ? localLesson(info.lesson, lang).title : lessonId });
    }
  }
  return [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
}

export function glossaryView(ctx, params = {}) {
  const lang = getLang(ctx.store);
  const all = buildGlossary(lang);
  let q = params.q || '';
  const root = h('div', {});
  root.appendChild(pageHeader(lang === 'id' ? 'Glosarium' : 'Glossary', lang === 'id' ? 'Arti istilah yang dipakai di lesson, dalam bahasa sederhana. Tiap istilah menaut ke lesson tempat muncul.' : 'Plain-language meanings of the terms used in the lessons. Each term links back to the lesson where it appears.'));
  const input = h('input', { type: 'search', id: 'gl-q', value: q, placeholder: lang === 'id' ? 'Cari istilah atau kata dalam artinya' : 'Search a term or a word in its meaning', 'aria-label': 'Search glossary' });
  const count = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const list = h('dl', { class: 'glossary' });
  input.addEventListener('input', () => { q = input.value; draw(); });
  root.append(h('label', { class: 'filter grow', for: 'gl-q' }, h('span', { class: 'small muted' }, 'Search'), input), count, list);
  function draw() {
    const rows = all.filter((e) => !q || `${e.term} ${e.meaning}`.toLowerCase().includes(q.toLowerCase()));
    count.textContent = lang === 'id' ? `${rows.length} dari ${all.length} istilah` : `${rows.length} of ${all.length} terms`;
    list.replaceChildren(...rows.flatMap((e) => [
      h('dt', {}, e.term),
      h('dd', {}, e.meaning, ' ', h('span', { class: 'small muted' }, e.lessons.map((l, i) => [i ? ', ' : '', h('a', { href: `#/module/${l.module}?lesson=${encodeURIComponent(l.id)}` }, l.title)]))),
    ]));
    if (!rows.length) list.appendChild(h('p', { class: 'muted' }, 'No term matches. Try a shorter word.'));
  }
  draw();
  return root;
}
