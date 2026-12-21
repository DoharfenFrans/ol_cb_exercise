# Agent Build Brief --- Coderbyte Prep Lab

> \*\*Purpose:\*\* Build a complete, locally hosted study and testing web
> app for a two-day preparation sprint for the
> Support Engineer Coderbyte assessment.
>
> \*\*Primary user:\*\* A cloud/platform operations engineer with practical
> Kubernetes, cloud infrastructure, monitoring, and production
> support experience; stronger in operations than in advanced Bash and
> SQL Server. The app must close gaps without wasting time reteaching
> basic Kubernetes concepts.
>
---

## 1\. Your role and execution rules

Act as a senior full-stack engineer, technical curriculum designer, and
assessment author. Build the application in the current repository.

1. Inspect the repository before changing anything. Identify the
existing stack, package manager, scripts, and conventions.
2. If the repository is empty, use **Vite + React + TypeScript**.
Prefer a lightweight stack and avoid unnecessary dependencies.
3. Build a polished, responsive localhost application that works on
desktop and mobile for study mode. The timed final mock must display
a clear warning that the real assessment requires a computer and
webcam or microphone.
4. All lessons, questions, answer keys, scoring rules, and progress
data must work offline after the app has been installed/run. No
external AI API, backend account, analytics, telemetry, or paid
service.
5. Persist progress, answers, bookmarks, notes, and mock results in
`localStorage`. Add export/import of progress as JSON and a
reset-progress action with confirmation.
6. Never expose answer keys before a learner submits the relevant
challenge or explicitly opens the answer key section. In final mock
mode, keep all solutions hidden until the mock is submitted.
7. Do not use real credentials, destructive commands, or instructions
that could damage a real system. Use fictional datasets, sample
logs, and safe sandbox scenarios.
8. Make every interactive control functional. No dead buttons, fake
terminal execution, or non-working navigation.
9. Include a README with install/run/build/test instructions. Add
automated tests for scoring, timer behavior, answer validation, and
progress persistence.
10. After implementation, run lint/typecheck/tests/build (or the
repository equivalents), fix failures, and summarize exactly what
works and any remaining limitations.

## 2\. Product requirements

### App name and experience

Name: **Exercise**

Visual direction: - Professional engineering dashboard, clean and
focused. - Dark and light theme toggle. - Responsive sidebar/navigation
on desktop and compact navigation on mobile. - Clear progress
indicators, estimated study time, difficulty labels, and completion
states. - Code blocks with copy buttons and syntax highlighting if the
chosen stack supports it cleanly. - Avoid clutter, gamification that
distracts, and huge paragraphs. Use concise explanations, practical
examples, and expandable deeper notes.

### Main navigation

1. **Dashboard** --- two-day plan, overall progress, weak areas, recent
scores, continue-learning action.
2. **Day 1: Foundations** --- infrastructure, Linux troubleshooting,
Bash, SQL/T-SQL.
3. **Day 2: Operations** --- Kubernetes troubleshooting, incident
management, written communication, spoken explanation.
4. **Practice Arena** --- topic filters, difficulty filters, retry
incorrect questions, flash review.
5. **Final Mock Assessment** --- timed 105-minute advanced assessment
matching the recruiter email's structure.
6. **Results \& Answer Key** --- score breakdown, corrections, model
answers, explanations, rubric.
7. **Reference Library** --- official documentation links and quick
reference sheets.

### Learning interaction

Every topic module must contain: - Learning objectives. - Short concept
notes (aim for 5--10 minutes, not a textbook chapter). - Key
commands/syntax with explanation and safe examples. - "How to reason
about it" troubleshooting checklist. - At least 3 challenges per topic:
one foundational, one practical, one advanced. - Hints available
progressively (Hint 1, Hint 2); using a hint should be visible in the
score breakdown but should not prevent completion. - Submit/check
answer, detailed correction, why distractors/wrong approaches are wrong,
and retry. - Mark as understood / revisit. - Reference links for deeper
study.

Use a mixture of: - Multiple choice and multiple select. - Short text
answers with keyword/rubric-based evaluation. - Code/query writing in an
editor-like text area with test cases or structured rubric checks. -
Log/output interpretation. - Incident ordering and prioritization
exercises.

Do not pretend to execute Bash, SQL Server, or Kubernetes commands in a
real environment. For code challenges, evaluate using deterministic test
cases where practical; otherwise use rubric-based self-assessment and
clearly explain the evaluation limits. For SQL, use a safe in-browser
SQL engine only if it can be bundled locally and supports the required
syntax; otherwise use static test cases and expected-result validation.
Be explicit that SQL Server-specific syntax is assessed conceptually
when no SQL Server engine is present.

\---

## 3\. Two-day learning plan

The user has two days. Make the plan realistic and time-boxed. Include a
checklist and allow modules to be completed out of order.

### Day 1 --- Infrastructure, Linux, Bash, SQL Server (approximately 7--8 focused hours)

\---

Block                         Duration Module            Required outcome

\---

1                               60 min Infrastructure    Diagnose common
fundamentals      CPU, memory, disk,
network, DNS, port,
HTTP and service
issues

2                               45 min Linux             Select commands,
troubleshooting   interpret output,
identify next
evidence to collect

3                              100 min Bash scripting    Write safe scripts
using variables,
quoting,
conditionals,
loops, functions,
exit codes, pipes
and text processing

4                               90 min SQL and T-SQL     Write
SELECT/JOIN/GROUP
BY queries and
reason about SQL
Server connections,
blocking, deadlocks
and slow queries

5                               45 min Mixed MCQ drill   Infrastructure +
database questions
under time pressure

6                               30 min Review            Retry wrong answers
and write a
personal weak-area
note
---

Include breaks between blocks. The app should track active study time
but should not enforce the schedule.

### Day 2 --- Kubernetes, incidents, communication, mock (approximately 7--8 focused hours)

\---

Block                         Duration Module            Required outcome

\---

1                              100 min Kubernetes        Diagnose Pending,
troubleshooting   CrashLoopBackOff,
ImagePullBackOff,
OOMKilled, probe
failures,
networking and
rollout issues

2                               75 min Incident          Work from impact →
investigation     evidence →
hypotheses → safe
mitigation →
verification

3                               45 min Written           Produce concise,
communication     evidence-based
updates for
technical and
non-technical
stakeholders

4                               30 min Spoken            Explain a technical
explanation       solution clearly in
practice          30--60 seconds

5                               45 min Mixed advanced    Mixed Bash, SQL,
drill             Kubernetes and
infrastructure

6                              105 min Final mock        Complete a
assessment        single-sitting
timed simulation

7                               30 min Review            Read correction,
answer key and
weak-area
recommendations
---

The app must recommend completing all learning modules before starting
the final mock. Let the user start regardless, but show a warning if key
modules are incomplete.

\---

## 4\. Curriculum content specification

Create original, accurate content for every item below. Each module must
include concise notes, examples, at least three challenges, answer
explanations, and official reference links.

### A. Infrastructure fundamentals

Cover: - CPU saturation vs load average; memory pressure, swap, OOM
symptoms. - Disk capacity vs inode exhaustion; I/O latency and
read/write bottlenecks. - Process and service health; systemd service
status and restart implications. - DNS resolution, TCP connectivity,
ports, routing, firewall/security group basics. - HTTP status families,
TLS basics, latency, timeout, connection refused, connection reset. -
Monitoring: metrics vs logs vs traces; alert symptoms vs root-cause
evidence. - Cloud primitives: VM, block/object storage, managed
database, VPC/subnet/route/firewall. - Dependency mapping and
blast-radius assessment.

Challenges should include interpreting command output (`top`, `free`,
`df -h`, `df -i`, `ps`, `systemctl`, `ss`, `curl`, `dig`/`nslookup`),
selecting the next diagnostic step, and distinguishing DNS failure from
TCP refusal, timeout, TLS error, and application 5xx.

### B. Linux and operational command line

Cover: - Filesystem navigation, permissions, ownership, processes and
signals. - `grep`, `awk`, `sed`, `cut`, `sort`, `uniq`, `head`, `tail`,
`find`, `xargs`. - Pipes, redirection, stdin/stdout/stderr. - Log
inspection and time-window filtering. - Safe command habits: inspect
before mutate; avoid broad destructive commands. - Exit status and
process return codes.

Challenges should ask the learner to find error lines, count
occurrences, inspect the latest logs, identify a process, check a
listening port, and choose safe diagnostic commands.

### C. Bash scripting

Cover: - Shebang, variables, quoting, parameter expansion, command
substitution. - Positional arguments (`$1`, `$#`, `$@`), input
validation. - `if`, `case`, `for`, `while`, functions and return
codes. - `\[\[ ... ]]`, numeric/string/file tests, arithmetic. - Pipes,
redirection, `grep`/`awk`/`sed`, `read`. - `set -euo pipefail`: what it
does and important caveats; do not imply it eliminates all error
handling. - Exit codes, traps, temporary files and cleanup. -
Idempotency, timeouts, retries with bounded attempts, logging. - Shell
quoting and injection risks; avoid `eval`. - Portability considerations:
Bash vs POSIX `sh`.

Challenges must include: 1. Parse command-line arguments and validate
required input. 2. Analyze a log file and count matching errors without
breaking on spaces. 3. Create a disk/service health-check script with
threshold handling and meaningful exit codes. 4. Advanced: retry a
failing health endpoint a bounded number of times, log each attempt, and
fail cleanly. 5. Debug a deliberately flawed script involving quoting,
unquoted variables, pipeline exit status, or unsafe assumptions.

Provide expected behavior and edge cases, not just a single canonical
code answer.

### D. SQL and Microsoft SQL Server / T-SQL

Cover: - Relational concepts, tables, rows, primary keys, foreign keys,
NULL. - `SELECT`, `WHERE`, `ORDER BY`, `DISTINCT`, `TOP`. -
`INNER JOIN`, `LEFT JOIN`, join cardinality and accidental row
multiplication. - `COUNT`, `SUM`, `AVG`, `GROUP BY`, `HAVING`. -
Subqueries and common table expressions (CTEs). - `INSERT`, `UPDATE`,
`DELETE`; transactions and safe WHERE clauses. - Index fundamentals and
why indexes are not a universal fix. - Query execution/performance
basics, Query Store concept. - Connection failures: host, port,
credentials, network, TLS, service availability. - Blocking vs deadlock;
transaction duration and lock contention. - SQL Server-specific details:
T-SQL, `TOP`, `GETDATE()`, `ISNULL`/`COALESCE`, `TRY...CATCH`,
`BEGIN TRAN`/`COMMIT`/`ROLLBACK`, `GO` as a client batch separator (not
a T-SQL statement).

Use a fictional schema: -
`Customers(CustomerID, CustomerName, Region)` -
`Orders(OrderID, CustomerID, OrderDate, Status, TotalAmount)` -
`OrderItems(OrderItemID, OrderID, ProductID, Quantity, UnitPrice)` -
`Incidents(IncidentID, ServiceName, Severity, Status, CreatedAt, ResolvedAt)`

Challenges must include joins, aggregation, finding duplicate or
orphaned data, safe updates inside transactions, and diagnosing
slow/blocking queries from scenario evidence. Clearly distinguish syntax
valid in generic SQL from SQL Server-specific T-SQL.

### E. Kubernetes

Cover: - Pod, Deployment, ReplicaSet, StatefulSet, DaemonSet,
Job/CronJob. - Control plane and worker node roles at a conceptual
level. - Scheduling, requests/limits, taints/tolerations and affinity
basics. - Pod lifecycle and common states/reasons. - `CrashLoopBackOff`,
`Pending`, `ImagePullBackOff`, `ErrImagePull`, `OOMKilled`. - Readiness
vs liveness vs startup probes. - Services (ClusterIP, NodePort,
LoadBalancer), DNS and endpoint selection. - Ingress at a conceptual
level. - ConfigMaps, Secrets and environment/config injection. - PV/PVC
and storage mount failures. - Events, logs, previous logs, describe,
rollout history/status/undo. - RBAC/service accounts at a basic
troubleshooting level. - ResourceQuota/LimitRange and namespace
constraints. - Safe incident handling: collect evidence before
restarting/deleting; understand blast radius.

Challenges must include: 1. Diagnose a CrashLoopBackOff using
`describe`, current/previous logs and events. 2. Diagnose Pending due to
requests, quota, node capacity or scheduling constraints. 3. Diagnose
ImagePullBackOff from image reference, registry auth or network
evidence. 4. Diagnose Service with no endpoints / failed readiness. 5.
Advanced multi-symptom case combining deployment rollout, probe
failures, resource limits and database dependency. 6. Choose safe
commands and explain what each output proves.

Use generic Kubernetes behavior; mention OpenShift only as contextual
familiarity, not as a required product dependency.

### F. Incident investigation and communication

Teach a repeatable sequence: 1. Establish impact, scope, start time,
affected users/services and severity. 2. Confirm symptoms and
distinguish symptoms from causes. 3. Gather time-correlated evidence:
metrics, logs, events, recent changes, dependency health. 4. Form
explicit hypotheses and test the highest-value/lowest-risk first. 5.
Preserve evidence and avoid premature disruptive actions. 6. Mitigate
safely with approval/rollback awareness. 7. Verify recovery from
user/service perspective. 8. Communicate status, impact, actions, known
facts, unknowns, next update time. 9. Document timeline, root cause
(only if evidence supports it), follow-up and prevention.

Teach concise status updates using: - **Impact** - **Evidence** -
**Actions taken** - **Current status** - **Next step / next update**

Challenges should include incident prioritization, ordering diagnostic
steps, writing an initial update, writing a technical handover, and
avoiding unsupported root-cause claims.

### G. Spoken explanation

Provide 5 prompts. The learner can type a transcript or record locally
only if browser APIs are implemented safely and permission is explicit.
Do not upload or transmit audio. If recording is not implemented,
provide a 30--60 second script text box and a self-review rubric: -
Clear problem statement. - Logical sequence. - Correct technical
reasoning. - Explanation of trade-offs. - Concise English and
understandable delivery.

\---

## 5\. Final Mock Assessment --- required exact structure

Build one advanced, worst-case practice simulation with a **105-minute
countdown** and these sections, matching the recruiter email's stated
format:

\---

Section                             Required content

\---

A. Infrastructure \& databases MCQ   12 advanced questions (mix of
single and multiple select)

B. Bash technical challenge         1 substantial short coding
challenge

C. SQL Server technical challenge   1 substantial T-SQL challenge

D. Kubernetes technical challenge   1 substantial troubleshooting
challenge

E. Incident investigation \&         3 written scenario questions
communication

F. Spoken explanation               One short explanation prompt; typed
transcript is acceptable for local
practice
---

The email specifies three short technical challenges (Bash, SQL Server,
Kubernetes), three written incident questions, infrastructure/database
multiple-choice questions, and one spoken explanation challenge. Do not
add extra scored sections to the mock. The 12 MCQs are a practice design
choice because the recruiter did not disclose the actual number of
questions.

### Mock rules

* 105 minutes, single sitting.
* Start confirmation must explain that the timer cannot be paused once
started.
* Persist the start timestamp and remaining time so a refresh does not
reset the clock. If the app is closed, the countdown continues based
on elapsed wall-clock time.
* Provide section navigation and a visible timer.
* Allow flag-for-review and unanswered question tracking.
* Do not show solutions, correctness, or hints during the mock.
* Autosave answers locally.
* Submit early or auto-submit at zero.
* After submission, show total score, section scores, rubric details,
time used, unanswered items, and full answer key.
* The mock must work without a real Bash shell, SQL Server instance,
or Kubernetes cluster; use deterministic test fixtures and
transparent rubrics. Clearly state these limits.

### Author the actual advanced mock questions

Write original questions, not placeholders. Make the difficulty
deliberately challenging but fair for a candidate with production
operations experience.

**A. Infrastructure \& database MCQ --- 12 questions** Include at
least: - CPU/load vs memory pressure interpretation. - Disk full vs
inode exhaustion. - DNS vs TCP vs TLS vs HTTP diagnosis. - HTTP
502/503/504 interpretation. - Metrics/logs/traces evidence selection. -
SQL join aggregation correctness. - NULL semantics and `COUNT(column)`
vs `COUNT(\*)`. - Blocking vs deadlock. - Transaction safety and
rollback. - Index/query plan trade-off. - SQL Server connection timeout
investigation. - Incident prioritization based on impact and evidence.

At least 4 questions should be multi-select. Each question must have a
clear answer key and explanation for every option.

**B. Bash challenge** Create a realistic task: write a script that reads
a supplied service-health log or fixture, filters a target service/time
window, counts `ERROR` and `WARN`, detects a threshold breach, handles
missing input/invalid arguments, prints a concise summary, and exits
with documented codes. Include edge cases: whitespace, empty file, no
matching service, malformed lines, and filenames containing spaces.
Provide deterministic hidden-style tests in the local grader, but reveal
them only after submission. Do not require actual network calls.

**C. SQL Server challenge** Use the fictional schema above. Ask for a
T-SQL query that reports per-service incident counts by severity over a
time window, includes services with zero matching incidents, avoids
duplicate inflation, and sorts deterministically. Add one follow-up
asking how to investigate a slow query or blocking report using
evidence. Grade query logic, joins, date filtering, grouping, NULL
handling and ordering. Provide a reference solution and acceptable
alternatives.

**D. Kubernetes challenge** Provide a fictional incident bundle
containing: - Deployment desired/available replica counts. - Pod
statuses and restart counts. - `describe` excerpts including probe
failures or OOMKilled. - Recent events. - Service endpoints or selector
details. - Resource requests/limits and node/quota clues. Ask the
learner to identify the most likely immediate failure, list the next
three evidence-gathering commands, propose a safe mitigation, and state
how recovery will be verified. The data must support a defensible answer
but not make root cause unrealistically obvious.

**E. Three written incident questions** 1. Initial investigation:
application intermittently returns 5xx; database latency and pod
restarts are both reported. Ask for ordered first actions and evidence,
not a guessed root cause. 2. Escalation/communication: service
degradation affects a subset of users; write a concise stakeholder
update using confirmed facts, unknowns, mitigation and next update. 3.
Recovery and handover: after a mitigation, error rate drops but one
dependency remains unhealthy; ask for verification, rollback/escalation
criteria, and handover notes.

For each written answer, use a transparent rubric. Score: - Correct
sequencing. - Evidence-first reasoning. - Scope/impact awareness. -
Safety and blast-radius awareness. - Verification. - Clear concise
communication. Do not grade exact wording or require one exact root
cause. Provide model answer after submission.

**F. Spoken explanation** Prompt the learner to explain the Bash or
Kubernetes solution in 30--60 seconds. Score with a self-review rubric,
not speech recognition. The assessment email says a spoken explanation
exists; the local app can provide a typed transcript practice
alternative and must disclose that it does not reproduce actual audio
evaluation.

### Scoring

Use a 100-point total, with clearly documented local practice weights: -
MCQ: 24 points. - Bash: 18 points. - SQL Server: 18 points. -
Kubernetes: 18 points. - Three written incident answers: 18 points total
(6 each). - Spoken explanation: 4 points.

For code/query tasks, use deterministic checks for objective
requirements and a rubric for reasoning/style. For written and spoken
tasks, show criterion-level scores and evidence for deductions. Do not
over-reward keyword matching; accept equivalent technically correct
phrasing. Explain that local scores are estimates.

Suggested interpretation: - 85--100: strong readiness; review any missed
advanced items. - 70--84: reasonable foundation; revisit weak
sections. - 55--69: significant gaps; repeat focused practice before the
mock. - Below 55: return to lessons and retry.

\---

## 6\. Corrector and answer-key requirements

Create a dedicated **Corrector \& Answer Key** section available after
each practice challenge is submitted and after the final mock is
submitted.

For every question, include: 1. Correct answer / reference
implementation. 2. Step-by-step reasoning. 3. Why tempting wrong answers
are wrong. 4. What evidence in the prompt supports the answer. 5. Common
mistakes. 6. A concise interview-style explanation. 7. Related lesson
links.

For Bash: - Explain each important line. - Include test cases and
expected exit codes. - Accept multiple valid implementations when
behavior is equivalent. - Identify unsafe patterns such as unquoted
expansions and unbounded retries.

For SQL: - Include reference T-SQL and explain joins, filtering,
grouping, NULL handling, transaction boundaries and ordering. - State
assumptions explicitly. - Accept equivalent query structures.

For Kubernetes: - Separate confirmed evidence, likely hypothesis, next
evidence, safe mitigation and verification. - Never present an
unsupported root cause as certain.

For written incidents: - Show a model concise answer and a
criterion-by-criterion rubric. - Give actionable feedback such as
"collect deployment revision and previous container logs before
recommending rollback," rather than generic praise.

For MCQ: - Explain why each option is correct or incorrect. - For
multi-select questions, explain partial-credit policy.

Keep the full answer key hidden until submission or explicit reveal in
study mode. Add a "review incorrect only" mode.

\---

## 7\. Reference library --- link to official docs

Use these as optional deeper reading. Links must open in a new tab and
be labeled clearly.

### Bash / Linux

* GNU Bash Reference Manual:
https://www.gnu.org/software/bash/manual/bash.html
* GNU Coreutils Manual:
https://www.gnu.org/software/coreutils/manual/coreutils.html
* Linux man-pages project: https://www.man7.org/linux/man-pages/

### SQL Server / T-SQL

* Transact-SQL reference:
https://learn.microsoft.com/en-us/sql/t-sql/language-reference
* T-SQL SELECT:
https://learn.microsoft.com/en-us/sql/t-sql/queries/select-transact-sql
* SQL Server troubleshooting on Linux:
https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-troubleshooting-guide
* SQL Server performance best practices:
https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-performance-best-practices

### Kubernetes

* Kubernetes concepts: https://kubernetes.io/docs/concepts/
* Debugging Pods:
https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/
* Debugging Services:
https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/
* Resource management:
https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
* Probes:
https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/
* kubectl reference: https://kubernetes.io/docs/reference/kubectl/

### Incident response / observability

* Google SRE Workbook: https://sre.google/workbook/table-of-contents/
* OpenTelemetry concepts: https://opentelemetry.io/docs/concepts/

\---

## 8\. Data model and implementation details

Use typed data structures for: - `Module`, `Lesson`, `Challenge`,
`Question`, `AnswerOption`. - `Attempt`, `UserProgress`, `MockSession`,
`MockResult`. - `RubricCriterion`, `ReferenceLink`, `StudyNote`.

Persist: - Module completion and confidence rating. - Challenge
attempts, answers, hint usage and scores. - Bookmarks and personal
notes. - Mock start time, submitted answers, flags, and final results. -
Theme and user preferences.

Timer correctness: - Store `startedAt` and `deadlineAt` as epoch
milliseconds. - Remaining time is `max(0, deadlineAt - Date.now())`. -
Refresh must not reset the timer. - Prevent a second active mock from
being created accidentally. - Handle browser tab visibility changes
without pausing the timer. - If the deadline has passed, submit/lock the
mock on next app load.

Evaluation correctness: - Validate required answers. - For multi-select,
use set equality or documented partial credit. - Normalize
whitespace/case only where appropriate. - Do not require exact code
formatting. - Rubric feedback must distinguish correctness from style. -
Keep scoring deterministic and testable.

Security/privacy: - Keep all data local. - No analytics or external
answer submission. - Do not store audio unless the user explicitly
starts a recording feature; recording is optional and should be omitted
if it complicates privacy or reliability. - Never claim a local score
predicts the employer's actual result.

\---

## 9\. Acceptance criteria

The build is complete only when all are true:

* \[ ] App starts locally using documented commands.
* \[ ] Dashboard shows the two-day plan and progress.
* \[ ] Every curriculum topic has concise material and at least 3
usable challenges.
* \[ ] Bash, SQL Server and Kubernetes have dedicated challenge
modules.
* \[ ] Incident investigation and communication practice includes at
least 3 scenarios.
* \[ ] Spoken explanation practice exists with a self-review rubric.
* \[ ] Final mock has exactly the six required components and the
105-minute timer.
* \[ ] Final mock has 12 infrastructure/database MCQs, including at
least 4 multi-select.
* \[ ] Final mock has one Bash, one SQL Server, one Kubernetes
challenge, three written incident questions and one spoken
explanation prompt.
* \[ ] Mock answers are hidden until submission.
* \[ ] Results page provides detailed corrections and the full answer
key.
* \[ ] Timer persists correctly across refresh and tab changes.
* \[ ] Progress persists locally and can be exported/imported.
* \[ ] No non-functional controls or placeholder questions remain.
* \[ ] Responsive layout works on desktop and mobile.
* \[ ] Typecheck, tests and production build pass.
* \[ ] README explains setup, usage, limitations and how to
reset/export progress.

## 10\. Build sequence

Implement in this order:

1. Inspect repository and establish app shell/navigation/theme.
2. Define typed content schema and local persistence.
3. Build dashboard and two-day plan.
4. Author and implement lessons/challenges for infrastructure and
Linux.
5. Author and implement Bash and SQL modules.
6. Author and implement Kubernetes and incident modules.
7. Implement practice scoring and correction engine.
8. Implement final mock timer/session persistence and submission flow.
9. Author the complete advanced mock and answer key.
10. Build results, weak-area review, references, export/import.
11. Add tests, run checks, fix defects, write README.

**Do not stop after scaffolding.** Populate the full curriculum and the
actual advanced mock questions, build all working interactions, and
verify the finished app end-to-end.

