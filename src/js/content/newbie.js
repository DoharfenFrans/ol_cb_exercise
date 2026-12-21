// Plain-language layer for every lesson. The technical lesson text is NOT shortened or replaced:
// each lesson shows this friendly start first, then the full technical notes unchanged.
// plain: analogy + what to remember (markdown). terms: [term, meaning in plain words].
const n = (plain, terms) => ({ plain, terms });

export const NEWBIE = {
  'infra.resources': n(
    `Think of a server as a restaurant kitchen. The **CPU** is the cooks, **memory (RAM)** is the counter space, the **disk** is the pantry and the **network** is the delivery door. When the restaurant is slow, the first question is always: *which of these four is the bottleneck?* This lesson teaches you to read the numbers that answer that question, and to avoid the classic trap of blaming the wrong one.

**Remember three things:** (1) a high "load" does not always mean busy CPUs, it can mean tasks waiting for the disk. (2) The "free" memory number is misleading, read "available". (3) A disk can be out of *space* or out of *file slots* (inodes), and the two look the same to the application.`,
    [['Load average', 'How many tasks are running or waiting, averaged over 1, 5 and 15 minutes. Only meaningful when compared with the number of CPU cores.'], ['CPU saturation', 'All cores are busy and work is queuing for a turn.'], ['I/O wait (wa)', 'Share of time the CPU sits idle because it is waiting for the disk or network storage.'],
      ['Swap', 'Disk space used as emergency memory. Much slower than RAM, so heavy swapping means memory trouble.'], ['Page cache (buff/cache)', 'Memory Linux uses to remember recently read files. It is given back instantly when programs need it, so it is not "wasted".'],
      ['OOM killer', 'A Linux safety mechanism that kills a process when the machine runs completely out of memory ("Out Of Memory").'], ['Inode', 'One "file slot" on a disk. Every file uses one. When they run out you cannot create files even if space remains.'],
      ['D state', 'A process stuck in uninterruptible sleep, usually waiting for disk. Many of them explain a high load with idle CPUs.']]),
  'infra.network': n(
    `Reaching a website is like sending a letter. First you look up the address (**DNS**), then you knock on the door (**TCP connect**), then you check each other's ID (**TLS**), and only then you ask your question (**HTTP**). Each step fails in its own recognisable way, so the *error message tells you which step broke*. That is the whole skill: do not say "the network is down", say "DNS failed" or "the door was closed (refused)" or "nobody answered (timeout)".

**Remember:** *refused* is fast and means "reachable, but nothing is listening". *Timed out* is slow and means "packets disappeared" (firewall, routing, host down). A certificate error means TCP already worked.`,
    [['DNS', 'The phone book of the internet: turns a name like api.example.com into an IP address.'], ['TCP / port', 'The reliable connection between two machines. A port is the numbered door of a service (for example 443 for HTTPS).'], ['TLS', 'The encryption and identity check done after connecting (the "S" in HTTPS). Certificates are the IDs.'],
      ['HTTP status code', 'The server\'s answer code: 2xx ok, 3xx redirect, 4xx you asked wrongly, 5xx the server failed.'], ['Connection refused', 'The machine answered "no one is listening on that port".'], ['Timeout', 'No answer at all within the waiting time.'], ['Connection reset', 'The other side abruptly hung up in the middle of the conversation.'],
      ['Reverse proxy / gateway', 'A middleman server (like nginx or a load balancer) that forwards requests to the real application. 502/503/504 usually describe the proxy-to-application part.'], ['Latency', 'How long something takes, for example from request to first byte.']]),
  'infra.observability': n(
    `Imagine a car. The **dashboard** (speed, temperature) is your *metrics*: quick numbers over time. The **black-box recorder** is your *logs*: a detailed diary of events. The **GPS route trace** is your *traces*: it shows where in the journey the time was spent. An alert is just the dashboard light turning red. It tells you something is wrong, not *why*.

**Remember:** an alert is a *symptom*. A cause needs evidence. Before you change anything, ask "who depends on this thing?" because the more things depend on it, the bigger the damage if you get it wrong.`,
    [['Metric', 'A number measured over time, such as error rate or CPU percent.'], ['Log', 'A time-stamped text record of something that happened.'], ['Trace', 'The recorded path of one request through several services, with the time spent in each.'],
      ['Symptom vs root cause', 'Symptom: what you observe ("slow"). Root cause: the underlying reason. Do not mix them up.'], ['Blast radius', 'How much could break if you take an action. A shared database has a big one.'], ['VM', 'A virtual computer rented from a cloud provider.'],
      ['Block / object storage', 'Block storage is a disk attached to one VM. Object storage is a web-accessible bucket of files.'], ['VPC / subnet', 'Your private network in the cloud, and a slice of it.'], ['Security group / firewall', 'Rules that decide which traffic may reach a machine.'], ['Managed database', 'A database run by the cloud provider. You use it but you do not control the operating system.']]),

  'linux.text': n(
    `A log file is a diary the server writes about itself. The tools in this lesson are highlighters and counters for that diary. The trick is the **pipe** (the \`|\` symbol): it works like an assembly line, where each small command does one job and hands its result to the next. Build the line one station at a time and look at the output after each one.

**Remember:** \`grep\` finds lines, \`awk\` works with columns, \`sort\` before \`uniq\` is mandatory, and always put quotes around your patterns.`,
    [['Pipe |', 'Sends the output of one command into the input of the next.'], ['grep', 'Prints only the lines that match a pattern.'], ['awk', 'A tiny language for working with columns ("fields") of text.'], ['sed', 'Edits or extracts text as it streams by, for example search and replace.'],
      ['Field', 'One column of a line, split by spaces or another separator.'], ['Regex', 'A pattern language for describing text, such as "digits only".'], ['ISO timestamp', 'Dates written as 2026-03-02T10:01:15Z. They sort correctly as plain text.'], ['uniq', 'Collapses repeated neighbouring lines, which is why the input must be sorted first.']]),
  'linux.procs': n(
    `A **process** is a running program, and a **service** is a process that is meant to keep running in the background. Everything here answers practical questions: *what is running, who is listening on this port, can I read this file, and how do I stop something politely?* Stopping politely matters: \`kill\` first asks the program to finish (SIGTERM), while \`kill -9\` pulls the plug.

**Remember:** a successful command returns exit status 0. Redirections are read left to right. Preview with \`ls\` or \`-print\` before you delete anything with \`find\` or \`xargs\`.`,
    [['PID', 'Process ID: the number that identifies a running process.'], ['Signal (SIGTERM / SIGKILL)', 'A message to a process. SIGTERM asks it to stop and clean up. SIGKILL ends it immediately without cleanup.'], ['Permissions rwx', 'Read, write, execute for the owner, the group and everyone else. A directory needs x to be entered.'],
      ['stdin / stdout / stderr', 'The three standard channels: input, normal output and error output.'], ['Redirection >', 'Sends output to a file instead of the screen. 2> does that for errors.'], ['Exit status', 'A number a command returns when it ends. 0 means success, anything else means some kind of failure.'],
      ['find + xargs', 'find searches for files. xargs turns that list into arguments for another command.'], ['Null separator (-print0 / -0)', 'A way to pass file names safely even when they contain spaces.']]),
  'linux.safe': n(
    `A good mechanic listens to the engine before opening it. The same attitude applies on a server: **look first, change later**. Most diagnostic commands only read, and those are safe. The danger comes from commands that delete, overwrite or restart, especially when they use wildcards or variables that might be empty.

**Remember:** if you cannot explain what a command will change, do not run it yet. Preview, narrow the scope, keep a copy.`,
    [['Read-only command', 'Looks at the system without changing it, such as ls, cat, grep, ss.'], ['Destructive command', 'Deletes or overwrites data, such as rm or a truncating redirect. Needs extra care.'], ['Glob / wildcard', 'A pattern like *.log that the shell expands into many file names.'], ['Dry run / preview', 'Showing what would happen without doing it, for example replacing rm with ls.'], ['Reload vs restart', 'Reload applies new configuration without stopping the service. Restart stops and starts it, dropping connections.']]),

  'bash.basics': n(
    `A Bash script is a **recipe saved as a file**: a list of commands the computer runs in order. A **variable** is a labelled box that holds a value. The biggest beginner mistake is forgetting that the shell *chops unquoted values into pieces at every space*. A file called \`Q1 report.txt\` would turn into two files. **Quotes keep a value in one piece**, so quote nearly every \`$variable\`.

**Remember:** put errors on stderr (\`>&2\`), check the number of arguments first, and validate input before using it.`,
    [['Shebang (#!)', 'The first line that says which program runs the script, for example #!/usr/bin/env bash.'], ['Variable', 'A named value: name="web server". Use it with $name.'], ['Quoting', 'Double quotes keep a value as one piece. Single quotes make everything literal.'], ['Word splitting', 'The shell breaking an unquoted value at spaces into separate arguments.'],
      ['Globbing', 'The shell turning * and ? into matching file names.'], ['Parameter expansion', 'Tricks like ${var:-default} to supply a default or trim text.'], ['Command substitution $(...)', 'Runs a command and uses its output as a value.'], ['Positional argument $1, $2', 'The values typed after the script name. $# counts them and "$@" lists them all.']]),
  'bash.control': n(
    `Programs need to make **decisions** (if), **repeat** things (for, while) and **reuse** steps (functions). Bash does all of this, with a few quirks of its own: tests live inside \`[[ ... ]]\`, and every command, including your functions, communicates success or failure through its **exit status** rather than a return value.

**Remember:** use \`[[ ]]\` for tests in Bash, quote the variables inside, use \`getopts\` for flags, and use \`case\` when one value has many outcomes.`,
    [['Conditional (if)', 'Run something only when a test is true.'], ['Loop (for / while)', 'Repeat steps over a list or until a condition changes.'], ['Function', 'A named block of commands you can call many times.'], ['case', 'A tidy way to pick between several options based on one value.'],
      ['Test operators -f -d -r', 'Short checks: is it a file, a directory, readable?'], ['getopts', 'A built-in helper that reads flags such as -n NAME and -c COUNT.'], ['Return code', 'The number a function or script ends with, used by the caller to decide what to do next.'], ['Arithmetic (( ))', 'Maths and number comparisons without quotes or dollar signs.']]),
  'bash.safety': n(
    `Scripts that run unattended must fail *loudly and cleanly*. Strict mode (\`set -euo pipefail\`) is like a **seat belt**: it helps in many accidents, but it does not drive the car. It has known blind spots, so you still check important commands yourself. A **trap** is a cleanup crew that runs when the script ends. A **bounded retry** tries a limited number of times, because "try forever" is just a hang.

**Remember:** never use \`eval\` on outside input, always cap retries, always log each attempt, and never promise that strict mode catches everything.`,
    [['set -e', 'Stop the script when a command fails (with several exceptions, such as inside an if).'], ['set -u', 'Treat use of an undefined variable as an error.'], ['pipefail', 'Make a pipeline fail if any step in it fails, not just the last one.'], ['trap', 'Run a command on exit or on a signal, typically to delete temporary files.'],
      ['Idempotent', 'Safe to run twice: the second run leaves the same result and does no harm.'], ['eval', 'Executes text as code. Dangerous when the text comes from users or files.'], ['Injection', 'Attacker-controlled text that ends up being executed as commands.'], ['Timeout', 'A time limit so a stuck command cannot hang the script.'], ['SIGPIPE', 'A signal sent when the reader of a pipe closes early (for example head), which can make a pipeline look like it failed.']]),
  'bash.text': n(
    `Most operational scripts do one thing: read a log or a command output, pick out what matters and report numbers. The real world is messy, so the lesson is as much about **edge cases** as about commands: empty files, lines that are broken, names with spaces and "nothing matched" results. A good script handles each of them on purpose.

**Remember:** pass shell values into awk with \`-v\`, print \`n+0\` so empty results show 0, and count malformed lines instead of crashing on them.`,
    [['awk -v', 'The safe way to hand a shell value into an awk program.'], ['Malformed line', 'A line that does not follow the expected format, for example a missing field.'], ['Edge case', 'An unusual input that often breaks scripts: empty, huge, odd characters.'], ['IFS / read -r', 'Settings that make "while read" keep each line exactly as it is.'], ['--', 'Tells a command that options are finished, so a file name starting with - is not misread.']]),
  'bash.portability': n(
    `Bash is a rich language. \`sh\` is the *smaller common language* that many minimal systems (containers, Alpine, Debian's dash) provide. A script that uses Bash-only features will break when run with \`sh\`. Choose one deliberately: say \`#!/usr/bin/env bash\` when you need Bash features, or stay inside the common subset.

The second half is **security**: if user text can become a command, someone can run things you never intended.`,
    [['POSIX sh', 'The standard, minimal shell language that works nearly everywhere.'], ['Bashism', 'A feature that only Bash has, such as [[ ]], arrays or &>.'], ['dash', 'A small fast shell used as /bin/sh on Debian and Ubuntu.'], ['ShellCheck', 'A free tool that reads your script and warns about common bugs.'], ['Allow-list', 'Accepting only values you explicitly expect, instead of trying to block bad ones.']]),

  'sql.schema': n(
    `A database is a set of **spreadsheets with strict rules**, linked by ID numbers. A **JOIN** glues rows from two tables together using those IDs. **GROUP BY** sorts rows into piles and lets you count or add each pile. Two traps cause most wrong answers: (1) joining a table that has *many* rows per item multiplies the numbers, and (2) **NULL** means "unknown", so it never equals anything, not even itself.

**Remember:** decide what one row should mean (the "grain") before you join, use LEFT JOIN to keep rows without a match, and put the filter for the right table in the ON clause.`,
    [['Table / row / column', 'A spreadsheet, one line in it, one field in it.'], ['Primary key', 'The column that uniquely identifies each row, like an employee number.'], ['Foreign key', 'A column that points at another table\'s key, for example Orders.CustomerID.'], ['NULL', 'Missing or unknown value. Test it with IS NULL, never with = NULL.'],
      ['INNER vs LEFT JOIN', 'INNER keeps only rows that match on both sides. LEFT keeps every left row even without a match.'], ['Aggregate', 'A function that summarises many rows: COUNT, SUM, AVG.'], ['WHERE vs HAVING', 'WHERE filters rows before grouping. HAVING filters groups after.'], ['CTE (WITH)', 'A named temporary result you can reuse in the next query, which keeps big queries readable.'],
      ['Grain', 'What one row represents (one order? one order item?). Wrong grain gives inflated totals.'], ['Row fan-out', 'Rows repeating after a join to a "many" table, which multiplies sums.']]),
  'sql.data': n(
    `Changing data is riskier than reading it. A **transaction** is like a bank transfer: either every step happens or none of them does. That is why you wrap risky changes in \`BEGIN TRAN ... COMMIT\`, and why you can undo them with \`ROLLBACK\` if something looks wrong. The safe routine is: preview with a SELECT, change inside a transaction, check how many rows changed, then commit.

**Remember:** keep transactions short because they hold locks that block other people, and \`GO\` is a tool command, not SQL.`,
    [['Transaction', 'A group of changes treated as one unit: all succeed or all are undone.'], ['COMMIT / ROLLBACK', 'Make the changes permanent / undo them.'], ['Atomicity', 'The all-or-nothing property of a transaction.'], ['Lock', 'A reservation the database places on data being changed so others cannot disturb it.'],
      ['TRY...CATCH', 'T-SQL error handling: run code and, if it fails, jump to a recovery block.'], ['@@ROWCOUNT', 'The number of rows the last statement touched. A good safety check before COMMIT.'], ['GO', 'A batch separator understood by SSMS and sqlcmd. SQL Server itself never sees it.'], ['T-SQL', 'Microsoft\'s SQL dialect used by SQL Server.']]),
  'sql.perf': n(
    `An **index** is like the index at the back of a book: it lets the database jump straight to the right page instead of reading every page. The database's **query optimizer** is a GPS that picks a route (the *execution plan*). Slowness can come from a bad route, from missing shortcuts, or from a **traffic jam** (blocking) rather than from the query itself.

Two terms that sound alike: **blocking** is a queue (B waits for A, and A will finish eventually). A **deadlock** is a standoff (A waits for B and B waits for A), so SQL Server must choose one to cancel.

**Remember:** do not guess. Look at the plan, the waits and the history, then fix the cheapest real cause.`,
    [['Index', 'A sorted lookup structure that speeds up reads but costs time on writes.'], ['Scan vs seek', 'Scan reads everything. Seek jumps straight to the matching rows.'], ['Sargable', 'Written so the database can use an index. A function around the column usually breaks this.'], ['Execution plan', 'The step-by-step route the database used to run your query.'],
      ['Statistics', 'The database\'s notes about how data is spread, used to estimate row counts. Stale notes cause bad plans.'], ['Parameter sniffing', 'A plan built for one parameter value that is slow for other values.'], ['Query Store', 'A built-in history of plans and run times, handy for spotting a regression after a change.'], ['DMV', 'Dynamic Management View: a built-in read-only system view you query to see what the server is doing.'],
      ['Head blocker', 'The session at the front of a blocking queue that is not waiting for anyone.'], ['Deadlock victim', 'The session SQL Server cancels to break a deadlock (error 1205).'], ['Wait type', 'The reason a request is waiting, for example LCK_M_X for a lock.']]),
  'sql.ops': n(
    `When an application "cannot reach the database", imagine driving to a building. Check the **road** (name lookup and network), then the **gate** (is the service running, does the login work), then the **building** (CPU, memory, disk, log space). Many outages are not slow queries at all. A **connection pool** is a small set of ready-made connections the application reuses. If the app forgets to give connections back (a *leak*), the pool runs dry and everything times out.

**Remember:** read the error log first, tell "could not reach" from "reached but refused", and be careful with fixes that look easy such as raising limits, restarting or shrinking files.`,
    [['Connection pool', 'A cache of open database connections that the application reuses to save time.'], ['Connection leak', 'Code that opens connections but never closes them, slowly exhausting the pool.'], ['Error 18456', 'Login failed. The state number in the server log gives the real reason.'], ['SQL Browser', 'A helper service that tells clients which port a named instance uses (UDP 1434).'],
      ['Transaction log', 'The journal of all changes. It is needed for recovery, and it cannot be cleared while something still needs it.'], ['Log backup / recovery model', 'Under FULL recovery the log only shrinks after a log backup. Changing the model can break backup chains.'], ['tempdb', 'The shared scratch space used for sorts, temporary tables and row versions. It is recreated on restart.'],
      ['Version store', 'Old copies of rows kept for snapshot reads. A very old open transaction keeps it growing.'], ['Availability Group (AG)', 'A set of database copies on several servers with automatic failover.'], ['Listener', 'The stable name applications connect to so they always reach the current primary server.'], ['Failover', 'Moving the primary role from one server to another.']]),

  'k8s.workflow': n(
    `Kubernetes is a **manager that keeps your application running the way you described it**. You say "I want 4 copies of this app" (a *Deployment*) and the cluster keeps trying to make reality match. A **Pod** is one running copy. When something is wrong, the cluster already wrote down what it tried and why it failed: those notes are the *Events*, and they are the first thing to read.

**Remember:** go from the big picture (what is desired vs ready) down to one Pod, read events and logs, and do not delete or restart anything before you have saved the evidence.`,
    [['Pod', 'The smallest unit Kubernetes runs: one or more containers sharing a network address.'], ['Deployment / ReplicaSet', 'The Deployment describes the app and updates. It uses ReplicaSets to keep the right number of Pods.'], ['StatefulSet', 'Like a Deployment for apps that need stable names and their own storage, such as databases.'], ['DaemonSet', 'Runs one Pod on every (eligible) node, for example a log collector.'],
      ['Job / CronJob', 'Run-to-completion tasks, once or on a schedule.'], ['Namespace', 'A named section of the cluster used to separate teams or apps.'], ['Control plane', 'The brain of the cluster: API server, scheduler and controllers.'], ['kubelet', 'The agent on each node that actually starts containers.'], ['Events', 'The cluster\'s own log of what happened to an object, shown at the bottom of kubectl describe.']]),
  'k8s.states': n(
    `Pod statuses are like **package-tracking messages**: each one tells you *where the delivery got stuck*. "Pending" means it never got a home. "ImagePullBackOff" means it could not get the software it needs. "CrashLoopBackOff" means it starts, dies and Kubernetes keeps waiting longer between tries. "OOMKilled" means it used more memory than allowed.

**Remember:** the status is a symptom. The *reason* is in the events (for Pending and image problems) or in the previous logs and exit code (for crashes).`,
    [['Pending', 'The Pod exists but is not running yet, usually because it cannot be scheduled or its storage is not ready.'], ['Scheduler', 'The component that chooses which node a Pod runs on.'], ['CrashLoopBackOff', 'The container keeps crashing, and Kubernetes waits longer between restarts.'], ['ImagePullBackOff', 'The container image cannot be downloaded (wrong name, missing tag, no permission, network).'],
      ['OOMKilled / exit 137', 'The container passed its memory limit and was killed. 137 = 128 + signal 9.'], ['Requests vs limits', 'Request: what the scheduler reserves. Limit: the hard cap at runtime (memory over the cap is killed, CPU is slowed).'], ['Taint / toleration', 'A taint says "keep away unless you tolerate me", used to reserve nodes.'], ['ResourceQuota', 'A cap on the total resources a namespace may use.'], ['imagePullSecret', 'Credentials Kubernetes uses to download images from a private registry.']]),
  'k8s.probes': n(
    `Probes are health checks. **Readiness** is the "open for customers" sign: if it says closed, the Pod stops receiving traffic but is not restarted. **Liveness** is a pulse check: if it fails, Kubernetes restarts the container. **Startup** gives a slow starter extra time before the other two begin. A **Service** is a stable phone number that forwards calls to whichever Pods are ready, and it finds them using **labels**.

**Remember:** an empty *endpoints* list means no ready Pod matches the Service. The usual causes are a label mismatch, failing readiness or a wrong target port.`,
    [['Liveness / readiness / startup probe', 'Restart if dead / send traffic only if ready / allow time to boot.'], ['Service', 'A stable address and name that load-balances across matching Pods.'], ['Endpoints', 'The list of ready Pod addresses behind a Service.'], ['Label / selector', 'Tags on objects and the rule a Service uses to pick Pods with those tags.'],
      ['ClusterIP / NodePort / LoadBalancer', 'Internal only / a port on every node / an external cloud load balancer.'], ['Ingress', 'HTTP routing rules by host and path; needs an Ingress controller to act.'], ['ConfigMap / Secret', 'Settings and sensitive settings injected into Pods as variables or files.'], ['PV / PVC', 'A piece of storage / a Pod\'s request for storage.'],
      ['RBAC / ServiceAccount', 'Permission rules / the identity a Pod uses when talking to the Kubernetes API.'], ['LimitRange', 'Per-namespace default and min/max resource settings for containers.']]),
  'k8s.rollout': n(
    `A **rollout** replaces the old version of your app with a new one, a few Pods at a time, like swapping staff shift by shift so the shop never closes. Kubernetes keeps a **history of revisions**, so you can see exactly what changed and, if needed, go back with *undo*. When several things look broken at once, ask which symptom came first and which are only consequences.

**Remember:** a rollback is a mitigation, not a diagnosis. Save the logs first, get approval, and say clearly that the root cause is still open.`,
    [['Rollout / revision', 'One update of a Deployment, and the numbered snapshot it creates.'], ['rollout undo', 'Return to a previous revision. It changes production.'], ['maxUnavailable', 'How many Pods may be missing during an update. 0 keeps the old ones serving until the new ones are ready.'], ['Consequence vs cause', 'An effect that follows from another problem (for example OOM after a traffic shift) versus the first thing that went wrong.']]),

  'incident.sequence': n(
    `An incident is when something important is broken or at risk. Handling it well is a **routine, like a paramedic's**: find out how bad it is and who is affected, stabilise, work out what is happening, treat with the safest action, then check the patient really recovered. The order matters, because acting before you understand the scope often makes things worse.

**Remember the loop:** impact, evidence, hypotheses, safe mitigation, verification, communication, documentation.`,
    [['Incident', 'An unplanned event that harms or threatens a service.'], ['Impact / scope', 'Who and what is affected, how badly, since when.'], ['Severity (SEV1-3)', 'A label for how serious the incident is, based on impact.'], ['Hypothesis', 'A specific, testable guess about the cause.'], ['Mitigation', 'An action that reduces the harm, even if it does not fix the root cause.'], ['Rollback', 'Returning to a known good version or setting.'], ['Verification', 'Proof that users are really recovered, measured the same way as the problem.'], ['Root cause', 'The underlying reason, only stated when the evidence supports it.']]),
  'incident.reasoning': n(
    `Good responders are careful with words. "This happened at the same time" is **not** the same as "this caused it". The skill is to rank your evidence (a log line that names the failure beats a graph that merely moved), keep several explanations alive, and choose the test that is cheap and safe.

**Remember:** write facts, hypotheses and unknowns in separate columns, and prefer "I am confirming whether..." over "the cause is...".`,
    [['Correlation vs causation', 'Two things happening together do not prove one caused the other.'], ['Direct vs correlated evidence', 'Direct: names the failure. Correlated: changed at the same time.'], ['Falsify', 'Look for a result that would prove your hypothesis wrong.'], ['Unknown', 'Something you have not checked yet. Say so out loud.'], ['Blast radius', 'How far the damage spreads if an action goes wrong.']]),
  'incident.mitigation': n(
    `Mitigation is **stopping the bleeding, not performing surgery**. Choose the smallest change that you can undo and that affects the fewest people. Before you act, answer four questions: what do I expect to change, what else might change, how do I undo it, and who must approve? Afterwards, check recovery with the same measure that showed the problem.

**Remember:** write down rollback or escalation criteria in advance, for example "if errors are above 2% ten minutes after the change, roll back".`,
    [['Reversible action', 'A change you can undo quickly, such as a rollback or a feature flag.'], ['Feature flag', 'A switch that turns a feature on or off without a new deployment.'], ['Approval', 'Agreement from the service owner or incident lead before a risky change.'], ['Rollback criteria', 'The trigger that tells you to undo the change.'], ['Synthetic check', 'An automated test that behaves like a user, used to verify recovery.'], ['Baseline', 'The normal level of a metric, to compare against.']]),

  'comms.update': n(
    `Think of an airline captain's announcement: short, calm, factual, and it tells you what happens next. A good status update works the same way. Use five headings so readers always find the same thing in the same place: **Impact, Evidence, Actions taken, Current status, Next step**. Always give the *time* of the next update, because it lets people stop interrupting you.

**Remember:** numbers and UTC times beat adjectives, unknowns are allowed (and respected), and an unconfirmed cause must never be written as a fact.`,
    [['Stakeholder', 'Anyone who needs to know or decide: managers, support, customers.'], ['UTC', 'A single worldwide time standard, so nobody misreads a time zone.'], ['Impact statement', 'One or two sentences saying who is affected, how much and since when.'], ['Next update time', 'The promised time of your next message, even if there is nothing new.'], ['Confirmed / suspected / unknown', 'Three labels that keep facts and guesses apart.']]),
  'comms.audience': n(
    `The same incident needs different messages for different readers. A manager wants to know what customers feel and when it will be better. An engineer wants names, versions, error text, links and what you already ruled out. A **handover** is a message to a colleague who must continue your work *without being able to ask you questions*, so it has to stand on its own.

**Remember:** write for the person who reads it cold, include times, and end with what to check next and when to escalate.`,
    [['Technical vs non-technical audience', 'Engineers get details and evidence. Business readers get effect, scale, action and timing.'], ['Handover', 'Notes passed to the next person on duty, with state, timeline, open items and contacts.'], ['Speculation', 'Guessing presented as fact. Avoid it.'], ['Escalation trigger', 'A clear condition that tells the reader when to call for more help.']]),

  'spoken.method': n(
    `Explaining out loud is a skill separate from knowing the answer. Give your listener a **map**: what the problem was, what you did in order, why, and what the risk is. A simple frame is **Problem, Approach, Steps, Trade-off, Verify**. Practise saying it in about 45 seconds, which is roughly 80 to 150 words. Do not read code aloud symbol by symbol.

**Remember:** short sentences, ordering words (first, then, finally), and one honest trade-off. Practise out loud with a timer too, because this app can only check your typed transcript.`,
    [['Trade-off', 'A benefit you get in exchange for a cost, for example speed versus safety.'], ['Transcript', 'The written version of what you would say.'], ['Pace', 'Roughly 2 to 2.5 words per second in normal speech.'], ['Self-review', 'Scoring your own answer against a checklist, honestly.']]),
};
