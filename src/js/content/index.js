import infra from './infra.js';
import linux from './linux.js';
import bash from './bash.js';
import sql from './sql.js';
import k8s from './k8s.js';
import incident from './incident.js';
import comms from './comms.js';
import spoken from './spoken.js';
import mock from './mock-content.js';
import { NEWBIE as NEWBIE_DATA } from './newbie.js';
export const NEWBIE = NEWBIE_DATA;

export const MODULES = [infra, linux, bash, sql, k8s, incident, comms, spoken];
export const MOCK = mock;

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));

export const ALL_QUESTIONS = MODULES.flatMap((m) => m.challenges);
export const QUESTION_BY_ID = Object.fromEntries([...ALL_QUESTIONS, ...mock.sections.flatMap((s) => s.questions)].map((q) => [q.id, q]));

export const LESSON_INDEX = Object.fromEntries(MODULES.flatMap((m) => m.lessons.map((l) => [l.id, { module: m.id, lesson: l }])));

/** Core modules whose completion is recommended before the final mock. */
export const KEY_MODULES = ['infra', 'linux', 'bash', 'sql', 'k8s', 'incident', 'comms', 'spoken'];

/** Time-boxed plan from the brief. `module` links to a module page, `route` to another view. */
export const PLAN = [
  {
    day: 1, title: 'Day 1: Foundations', hours: '7 to 8 focused hours',
    blocks: [
      { id: 'd1b1', minutes: 60, title: 'Infrastructure fundamentals', outcome: 'Diagnose common CPU, memory, disk, network, DNS, port, HTTP and service issues', module: 'infra' },
      { id: 'd1b2', minutes: 45, title: 'Linux troubleshooting', outcome: 'Select commands, interpret output, identify the next evidence to collect', module: 'linux' },
      { id: 'd1b3', minutes: 100, title: 'Bash scripting', outcome: 'Write safe scripts: variables, quoting, conditionals, loops, functions, exit codes, pipes, text processing', module: 'bash' },
      { id: 'd1b4', minutes: 90, title: 'SQL and T-SQL', outcome: 'Write SELECT/JOIN/GROUP BY and reason about connections, blocking, deadlocks and slow queries', module: 'sql' },
      { id: 'd1b5', minutes: 45, title: 'Mixed MCQ drill', outcome: 'Infrastructure and database questions under time pressure', route: '#/practice?drill=day1' },
      { id: 'd1b6', minutes: 30, title: 'Review', outcome: 'Retry wrong answers and write a personal weak-area note', route: '#/practice?filter=incorrect' },
    ],
  },
  {
    day: 2, title: 'Day 2: Operations', hours: '7 to 8 focused hours',
    blocks: [
      { id: 'd2b1', minutes: 100, title: 'Kubernetes troubleshooting', outcome: 'Diagnose Pending, CrashLoopBackOff, ImagePullBackOff, OOMKilled, probes, networking and rollouts', module: 'k8s' },
      { id: 'd2b2', minutes: 75, title: 'Incident investigation', outcome: 'Impact, evidence, hypotheses, safe mitigation, verification', module: 'incident' },
      { id: 'd2b3', minutes: 45, title: 'Written communication', outcome: 'Concise, evidence-based updates for technical and non-technical stakeholders', module: 'comms' },
      { id: 'd2b4', minutes: 30, title: 'Spoken explanation practice', outcome: 'Explain a technical solution clearly in 30 to 60 seconds', module: 'spoken' },
      { id: 'd2b5', minutes: 45, title: 'Mixed advanced drill', outcome: 'Mixed Bash, SQL, Kubernetes and infrastructure', route: '#/practice?drill=day2' },
      { id: 'd2b6', minutes: 105, title: 'Final mock assessment', outcome: 'Complete a single-sitting timed simulation', route: '#/mock' },
      { id: 'd2b7', minutes: 30, title: 'Review', outcome: 'Read correction, answer key and weak-area recommendations', route: '#/results' },
    ],
  },
];

export const DRILLS = {
  day1: { title: 'Day 1 mixed MCQ drill (infrastructure + database)', modules: ['infra', 'sql'], kinds: ['mcq'] },
  day2: { title: 'Day 2 mixed advanced drill (Bash, SQL, Kubernetes, infrastructure)', modules: ['bash', 'sql', 'k8s', 'infra'], levels: ['advanced'] },
};

export const REFERENCE_LINKS = [
  { group: 'Bash / Linux', links: [
    { label: 'GNU Bash Reference Manual', url: 'https://www.gnu.org/software/bash/manual/bash.html' },
    { label: 'GNU Coreutils Manual', url: 'https://www.gnu.org/software/coreutils/manual/coreutils.html' },
    { label: 'Linux man-pages project', url: 'https://www.man7.org/linux/man-pages/' },
  ] },
  { group: 'SQL Server / T-SQL', links: [
    { label: 'Transact-SQL reference', url: 'https://learn.microsoft.com/en-us/sql/t-sql/language-reference' },
    { label: 'T-SQL SELECT', url: 'https://learn.microsoft.com/en-us/sql/t-sql/queries/select-transact-sql' },
    { label: 'SQL Server troubleshooting on Linux', url: 'https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-troubleshooting-guide' },
    { label: 'SQL Server performance best practices', url: 'https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-performance-best-practices' },
  ] },
  { group: 'Kubernetes', links: [
    { label: 'Kubernetes concepts', url: 'https://kubernetes.io/docs/concepts/' },
    { label: 'Debugging Pods', url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/' },
    { label: 'Debugging Services', url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/' },
    { label: 'Resource management for containers', url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/' },
    { label: 'Liveness, readiness and startup probes', url: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/' },
    { label: 'kubectl reference', url: 'https://kubernetes.io/docs/reference/kubectl/' },
  ] },
  { group: 'Incident response / observability', links: [
    { label: 'Google SRE Workbook', url: 'https://sre.google/workbook/table-of-contents/' },
    { label: 'OpenTelemetry concepts', url: 'https://opentelemetry.io/docs/concepts/' },
  ] },
];
