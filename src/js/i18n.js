// Indonesian study layer. Lessons, plain-language notes, objectives, checklists and command
// explanations can be shown in Indonesian. Questions, challenges, answers and code stay in English.
import { ID } from './content/id/index.js';

export const LANGS = ['en', 'id'];
export const getLang = (store) => (store.state.prefs.lang === 'id' ? 'id' : 'en');

const FENCE = /^(```|~~~)[\w-]*\n[\s\S]*?\n\1[ \t]*$/gm;
export function extractFences(md) { return String(md).match(FENCE) || []; }

/** Indonesian markdown uses {{code}} markers; each is replaced by the matching code block from the English lesson, so code can never drift. */
export function composeMd(idMd, enMd) {
  const blocks = extractFences(enMd);
  let n = 0;
  return String(idMd).replace(/\{\{code\}\}/g, () => blocks[n++] || '');
}
export function markerCount(idMd) { return (String(idMd).match(/\{\{code\}\}/g) || []).length; }

export function localLesson(lesson, lang) {
  const t = lang === 'id' && ID.lessons[lesson.id];
  if (!t) return { title: lesson.title, md: lesson.md, deep: lesson.deep, translated: false };
  return { title: t.title, md: composeMd(t.md, lesson.md), deep: t.deep !== undefined ? t.deep : lesson.deep, translated: true };
}
export function localNewbie(base, lessonId, lang) {
  const t = lang === 'id' && ID.newbie[lessonId];
  return t ? { plain: t.plain, terms: t.terms } : base;
}
export function localModule(mod, lang) {
  const t = lang === 'id' && ID.modules[mod.id];
  if (!t) return { short: mod.short, objectives: mod.objectives, checklist: mod.checklist, commands: mod.commands, translated: false };
  return {
    short: t.short, objectives: t.objectives,
    checklist: { title: t.checklist.title, steps: t.checklist.steps },
    commands: mod.commands.map((c, i) => ({ ...c, explain: t.commands[i] || c.explain })),
    translated: true,
  };
}
export function localCommand(cmd, lang) {
  const t = lang === 'id' && ID.commands[cmd.name];
  return t ? { ...cmd, summary: t.summary || cmd.summary, tip: t.tip !== undefined ? t.tip : cmd.tip } : cmd;
}

export const UI = {
  en: { objectives: 'Learning objectives', notes: 'Concept notes', commands: 'Key commands and syntax', challenges: 'Challenges', refs: 'Reference links', technical: 'Full technical notes', deeper: 'Deeper notes', newbie: 'New to this? Start here', terms: 'Plain-language terms', cmdHead: 'What it shows or does', note: 'Examples are read-only or use fictional names. They are not executed by this app.' },
  id: { objectives: 'Tujuan belajar', notes: 'Catatan konsep', commands: 'Perintah dan sintaks penting', challenges: 'Challenges', refs: 'Link referensi', technical: 'Catatan teknis lengkap', deeper: 'Catatan lebih dalam', newbie: 'Baru di topik ini? Mulai dari sini', terms: 'Istilah dalam bahasa sederhana', cmdHead: 'Apa yang ditampilkan atau dilakukan', note: 'Contoh di bawah bersifat read-only atau memakai nama fiktif. Aplikasi ini tidak menjalankannya.' },
};
