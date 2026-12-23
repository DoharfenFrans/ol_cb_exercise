// "typecheck": structural validation of every piece of content against the data model (src/js/types.js).
import { MODULES, MOCK, PLAN, LESSON_INDEX, MODULE_BY_ID, REFERENCE_LINKS } from '../src/js/content/index.js';
import { SECTION_WEIGHTS } from '../src/js/mock.js';
import { COMMANDS, COMMAND_TOOLS } from '../src/js/content/commands.js';
import { NEWBIE, QUESTION_BY_ID } from '../src/js/content/index.js';
import { ID } from '../src/js/content/id/index.js';
import { extractFences, markerCount } from '../src/js/i18n.js';
import { ISSUES, LOOKALIKES, MESSAGES, EXAMPLES, PHRASES, TERMS, TOPICS, FRAMEWORK } from '../src/js/content/templates.js';

const errors = [];
const err = (m) => errors.push(m);
const need = (c, m) => { if (!c) err(m); };
const str = (v) => typeof v === 'string' && v.trim().length > 0;

const REQUIRED_URLS = [
  'https://www.gnu.org/software/bash/manual/bash.html', 'https://www.gnu.org/software/coreutils/manual/coreutils.html', 'https://www.man7.org/linux/man-pages/',
  'https://learn.microsoft.com/en-us/sql/t-sql/language-reference', 'https://learn.microsoft.com/en-us/sql/t-sql/queries/select-transact-sql',
  'https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-troubleshooting-guide', 'https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-performance-best-practices',
  'https://kubernetes.io/docs/concepts/', 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/', 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
  'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/', 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
  'https://kubernetes.io/docs/reference/kubectl/', 'https://sre.google/workbook/table-of-contents/', 'https://opentelemetry.io/docs/concepts/',
];

const ids = new Set();
function checkQuestion(q, where) {
  const w = `${where}/${q.id}`;
  need(str(q.id), `${w}: id`);
  need(!ids.has(q.id), `${w}: duplicate id`); ids.add(q.id);
  for (const f of ['title', 'prompt', 'steps', 'evidence', 'mistakes', 'interview', 'topic']) need(str(q[f]), `${w}: missing ${f}`);
  need(['foundational', 'practical', 'advanced'].includes(q.level), `${w}: bad level`);
  need(Array.isArray(q.related), `${w}: related`);
  (q.related || []).forEach((r) => need(LESSON_INDEX[r], `${w}: unknown lesson ${r}`));
  if (q.kind === 'mcq') {
    need(q.options.length >= 3, `${w}: needs >= 3 options`);
    const ok = q.options.filter((o) => o.correct).length;
    need(ok >= 1, `${w}: no correct option`);
    need(q.multi ? ok >= 2 : ok === 1, `${w}: ${q.multi ? 'multi needs >= 2' : 'single needs exactly 1'} correct`);
    q.options.forEach((o) => need(str(o.text) && str(o.why), `${w}: option ${o.id} needs text and explanation`));
  } else if (q.kind === 'order') {
    need(q.items.length >= 4, `${w}: needs >= 4 items`);
    q.items.forEach((i) => need(str(i.text) && str(i.why), `${w}: item ${i.id}`));
  } else if (q.kind === 'rubric') {
    need(q.parts.length >= 1, `${w}: parts`);
    q.parts.forEach((p) => {
      need(str(p.id) && str(p.label), `${w}: part id/label`);
      need(p.criteria.length >= 3, `${w}/${p.id}: needs >= 3 criteria`);
      need(p.reference && str(p.reference.text), `${w}/${p.id}: needs a reference answer`);
      const cids = new Set();
      p.criteria.forEach((c) => {
        need(!cids.has(c.id), `${w}/${p.id}: duplicate criterion ${c.id}`); cids.add(c.id);
        need(c.points > 0 && str(c.label) && str(c.fix), `${w}/${p.id}/${c.id}: points/label/fix`);
        need(c.any || c.all || c.order || c.none, `${w}/${p.id}/${c.id}: no matcher`);
        for (const k of ['any', 'all', 'order', 'none']) (c[k] || []).forEach((r) => need(r instanceof RegExp, `${w}/${p.id}/${c.id}: ${k} must be RegExp`));
      });
    });
  } else if (q.kind === 'spoken') {
    need(q.selfReview && q.selfReview.length === 5, `${w}: 5 self-review criteria`);
    need(str(q.modelAnswer), `${w}: model answer`);
  } else err(`${w}: unknown kind ${q.kind}`);
}

const lessonIds = new Set();
for (const m of MODULES) {
  for (const f of ['id', 'title', 'short', 'difficulty']) need(str(m[f]), `module ${m.id}: ${f}`);
  need([1, 2].includes(m.day) && m.minutes > 0, `module ${m.id}: day/minutes`);
  need(m.objectives.length >= 3, `module ${m.id}: objectives`);
  need(m.lessons.length >= 1, `module ${m.id}: lessons`);
  m.lessons.forEach((l) => { need(!lessonIds.has(l.id), `duplicate lesson ${l.id}`); lessonIds.add(l.id); need(str(l.md) && l.minutes > 0, `lesson ${l.id}`); });
  need(m.checklist && m.checklist.steps.length >= 3, `module ${m.id}: checklist`);
  need(m.refs.length >= 1 && m.refs.every((r) => /^https:\/\//.test(r.url) && str(r.label)), `module ${m.id}: refs`);
  need(m.challenges.length >= 3, `module ${m.id}: needs >= 3 challenges`);
  const lv = new Set(m.challenges.map((c) => c.level));
  need(['foundational', 'practical', 'advanced'].every((l) => lv.has(l)), `module ${m.id}: needs foundational, practical and advanced challenges`);
  m.challenges.forEach((q) => { need(q.module === m.id, `${q.id}: module field`); checkQuestion(q, m.id); });
}

// Specific curriculum requirements
need(MODULE_BY_ID.bash.challenges.filter((q) => q.kind === 'rubric').length >= 5, 'bash: needs >= 5 code challenges (args, log, health, retry, debug)');
need(MODULE_BY_ID.k8s.challenges.length >= 6, 'k8s: >= 6 challenges');
need(MODULE_BY_ID.incident.challenges.length >= 3, 'incident: >= 3 scenarios');
need(MODULE_BY_ID.spoken.challenges.length === 5, 'spoken: exactly 5 prompts');

// Mock structure
const ids2 = MOCK.sections.map((s) => s.id).join('');
need(ids2 === 'ABCDEF', `mock sections must be A-F, got ${ids2}`);
const sec = Object.fromEntries(MOCK.sections.map((s) => [s.id, s]));
need(sec.A.questions.length === 12 && sec.A.questions.every((q) => q.kind === 'mcq'), 'mock A: 12 MCQ');
need(sec.A.questions.filter((q) => q.multi).length >= 4, 'mock A: >= 4 multi-select');
['B', 'C', 'D'].forEach((k) => need(sec[k].questions.length === 1, `mock ${k}: exactly 1 challenge`));
need(sec.E.questions.length === 3, 'mock E: 3 written questions');
need(sec.F.questions.length === 1 && sec.F.questions[0].kind === 'spoken', 'mock F: 1 spoken prompt');
MOCK.sections.forEach((s) => s.questions.forEach((q) => checkQuestion(q, `mock-${s.id}`)));
need(Object.values(SECTION_WEIGHTS).reduce((a, b) => a + b, 0) === 100, 'weights must sum to 100');
need(SECTION_WEIGHTS.A === 24 && SECTION_WEIGHTS.B === 18 && SECTION_WEIGHTS.C === 18 && SECTION_WEIGHTS.D === 18 && SECTION_WEIGHTS.E === 18 && SECTION_WEIGHTS.F === 4, 'weights per section');
// Written section: 6 points each, 6 criteria each
sec.E.questions.forEach((q) => need(q.parts[0].criteria.length === 6, `${q.id}: 6 rubric criteria`));
need(sec.B.questions[0].tests && sec.B.questions[0].tests.length >= 8, 'mock B: grader test cases');

// Plain-language layer: every lesson needs a friendly start and plain-word terms
for (const id of Object.keys(LESSON_INDEX)) {
  const n = NEWBIE[id];
  need(n, `lesson ${id}: missing plain-language layer (content/newbie.js)`);
  if (n) {
    need(str(n.plain) && n.plain.length > 250, `lesson ${id}: plain-language intro too short`);
    need(Array.isArray(n.terms) && n.terms.length >= 4 && n.terms.every((t) => t.length === 2 && str(t[0]) && str(t[1])), `lesson ${id}: needs >= 4 plain-word terms`);
  }
}
Object.keys(NEWBIE).forEach((id) => need(LESSON_INDEX[id], `newbie.js: unknown lesson ${id}`));

// Indonesian layer: complete, same structure as English, code blocks never duplicated or lost
for (const m of MODULES) {
  const t = ID.modules[m.id];
  need(t, `id: module ${m.id} has no Indonesian text`);
  if (t) {
    need(str(t.short) && t.objectives.length === m.objectives.length && t.objectives.every(str), `id: module ${m.id} objectives count must match (${m.objectives.length})`);
    need(t.checklist && str(t.checklist.title) && t.checklist.steps.length === m.checklist.steps.length && t.checklist.steps.every(str), `id: module ${m.id} checklist steps must match (${m.checklist.steps.length})`);
    need(t.commands.length === m.commands.length && t.commands.every(str), `id: module ${m.id} needs ${m.commands.length} command explanations, has ${t.commands.length}`);
  }
  for (const l of m.lessons) {
    const x = ID.lessons[l.id];
    need(x, `id: lesson ${l.id} not translated`);
    if (!x) continue;
    need(str(x.title) && str(x.md), `id: lesson ${l.id} title/md`);
    need(markerCount(x.md) === extractFences(l.md).length, `id: lesson ${l.id} has ${markerCount(x.md)} {{code}} markers but the English lesson has ${extractFences(l.md).length} code blocks`);
    need(!/```|~~~/.test(x.md), `id: lesson ${l.id} must use {{code}} instead of code fences`);
    need(!!x.deep === !!l.deep, `id: lesson ${l.id} deeper notes must exist in both languages or neither`);
    need(x.md.length > l.md.length * 0.4, `id: lesson ${l.id} looks truncated (${x.md.length} vs ${l.md.length} chars)`);
    const nb = ID.newbie[l.id], nbEn = NEWBIE[l.id];
    need(nb && str(nb.plain) && nb.terms.length === nbEn.terms.length && nb.terms.every((t) => t.length === 2 && str(t[0]) && str(t[1])), `id: newbie ${l.id} must have ${nbEn.terms.length} terms`);
    if (nb && nbEn) need(nb.terms.every((t, i) => t[0] === nbEn.terms[i][0]), `id: newbie ${l.id} term names must stay as in English (same order)`);
  }
}
Object.keys(ID.lessons).forEach((k) => need(LESSON_INDEX[k], `id: unknown lesson ${k}`));
COMMANDS.forEach((c) => need(ID.commands[c.name] && str(ID.commands[c.name].summary), `id: command "${c.name}" has no Indonesian summary`));
Object.keys(ID.commands).forEach((k) => need(COMMANDS.some((c) => c.name === k), `id: unknown command ${k}`));

// Answer templates: complete rows, known topics, links that resolve, every issue in a look-alike group
const topicIds = new Set(TOPICS.map((t) => t[0]));
const issueIds = new Set();
need(FRAMEWORK.length === 7, 'templates: framework has 7 points');
ISSUES.forEach((x) => {
  need(!issueIds.has(x.id), `template issue ${x.id}: duplicate`); issueIds.add(x.id);
  need(topicIds.has(x.topic), `template issue ${x.id}: unknown topic`);
  for (const f of ['issue', 'evidence', 'means', 'check', 'action', 'dont', 'idn']) need(str(x[f]), `template issue ${x.id}: missing ${f}`);
  need(Array.isArray(x.terms) && x.terms.length >= 3, `template issue ${x.id}: needs >= 3 terms`);
  need(QUESTION_BY_ID[x.practice], `template issue ${x.id}: practice link ${x.practice} does not exist`);
});
TOPICS.forEach(([t]) => need(ISSUES.filter((x) => x.topic === t).length >= 4, `templates: topic ${t} needs >= 4 issues`));
const grouped = new Set(LOOKALIKES.flatMap((l) => l.issues));
LOOKALIKES.forEach((l) => { need(l.issues.length >= 3 && l.tell.length >= 3 && str(l.idn), `look-alike ${l.id}: issues/tell/idn`); l.issues.forEach((id) => need(issueIds.has(id), `look-alike ${l.id}: unknown issue ${id}`)); });
ISSUES.forEach((x) => need(grouped.has(x.id), `template issue ${x.id}: not in any look-alike group`));
need(MESSAGES.length >= 6 && MESSAGES.every((m) => str(m.to) && str(m.text) && /\d\d:\d\d/.test(m.text)), 'templates: >= 6 team messages, each with a time');
need(EXAMPLES.length === 3 && EXAMPLES.every((e) => str(e.text) && e.why.length >= 4 && QUESTION_BY_ID[e.practice]), 'templates: 3 full examples with reasons');
need(PHRASES.length >= 5, 'templates: phrase groups');
TERMS.forEach((g) => { need(topicIds.has(g.topic) && g.items.length >= 5, `templates: terms for ${g.topic}`); g.items.forEach((t) => need(t.length === 3 && t.every(str), `templates: term ${t[0]} needs term, meaning and example`)); });
// Mock answers must not leak: sample examples may not reuse the mock's exact facts
const mockFacts = ['11:40 UTC', '15:10', 'ticket #4821'.replace('ticket ', ''), 'inventory-api', 'report-gen'];
[...EXAMPLES.map((e) => [e.id, e.text]), ...MESSAGES.map((m) => [m.to, m.text])].forEach(([id, text]) => ['11:40 UTC', '15:10 UTC', '15:05', 'inventory-api', '09:20 UTC'].forEach((f) => need(!text.includes(f), `templates ${id} reuses mock facts (${f})`)));

// Command dictionary
const toolIds = new Set(COMMAND_TOOLS.map((t) => t[0]));
const names = new Set();
need(COMMANDS.length >= 50, 'command dictionary: >= 50 entries');
COMMANDS.forEach((c) => {
  need(!names.has(c.name), `command ${c.name}: duplicate`); names.add(c.name);
  need(toolIds.has(c.tool) && str(c.name) && str(c.summary) && str(c.group), `command ${c.name}: tool/name/summary/group`);
  need(['read-only', 'changes state', 'destructive'].includes(c.safety), `command ${c.name}: safety label`);
  need(c.options.length >= 2 && c.options.every((o) => o.length === 2 && str(o[0]) && str(o[1])), `command ${c.name}: needs >= 2 options with explanations`);
  need(Array.isArray(c.examples), `command ${c.name}: examples`);
  if (c.safety === 'destructive') need(str(c.tip), `command ${c.name}: destructive commands need a safety tip`);
});
for (const must of ['grep', 'awk', 'sed', 'curl', 'ss', 'dig', 'journalctl', 'systemctl', 'kubectl logs', 'kubectl describe', 'kubectl rollout', 'sqlcmd', 'sys.dm_exec_requests', 'trap', 'getopts', 'df', 'ps', 'find', 'xargs']) need(COMMANDS.some((c) => c.name.startsWith(must)), `command dictionary missing: ${must}`);

// Plan
need(PLAN.length === 2 && PLAN[0].blocks.length === 6 && PLAN[1].blocks.length === 7, 'plan: 6 + 7 blocks');
PLAN.forEach((d) => d.blocks.forEach((b) => need(b.module ? MODULE_BY_ID[b.module] : /^#\//.test(b.route), `plan block ${b.id}`)));

// References
const urls = new Set(REFERENCE_LINKS.flatMap((g) => g.links.map((l) => l.url)));
REQUIRED_URLS.forEach((u) => need(urls.has(u), `reference link missing: ${u}`));

// No placeholder text
const blob = JSON.stringify([MODULES, MOCK], (k, v) => (v instanceof RegExp ? v.source : v));
for (const bad of ['TODO', 'FIXME', 'lorem ipsum', 'placeholder question', 'TBD']) need(!blob.includes(bad), `placeholder text found: ${bad}`);

if (errors.length) { console.error(`Validation failed (${errors.length}):\n- ${errors.join('\n- ')}`); process.exit(1); }
const total = MODULES.reduce((n, m) => n + m.challenges.length, 0);
console.log(`Content OK: ${MODULES.length} modules, ${LESSON_INDEX && Object.keys(LESSON_INDEX).length} lessons, ${total} challenges, mock with ${MOCK.sections.reduce((n, s) => n + s.questions.length, 0)} items.`);
