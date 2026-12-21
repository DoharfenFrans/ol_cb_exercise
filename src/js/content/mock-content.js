// Final mock assessment: 12 MCQ + Bash + SQL Server + Kubernetes + 3 written + 1 spoken.
import { mcq, rubric, spoken, crit } from './helpers.js';

const M = 'mock';
const adv = 'advanced';

// ---------- Section A: 12 infrastructure and database MCQs ----------
const A = [
  mcq({
    id: 'mock-a1', module: M, level: adv, topic: 'CPU vs memory', title: 'Load and memory interpretation',
    prompt: `A 8-core application server is slow. Snapshot:

\`\`\`
load average: 9.8, 9.5, 9.1
%Cpu(s): 91.0 us, 6.0 sy, 0.0 wa, 3.0 id
MiB Mem: 15990 total, 410 free, 3100 used, 12480 buff/cache
MiB Swap: 2048 total, 2040 free, 8 used
\`\`\`
What is the best interpretation?`,
    opts: [
      ['CPU saturation in user space. Memory is fine because most of it is reclaimable cache and swap is unused.', true, 'us+sy is 97% and load is above the core count. Swap is idle and cache is reclaimable, so there is no memory pressure.'],
      ['Memory exhaustion. "free" is only 410 MiB.', false, '"free" excludes page cache, which is reclaimable. Swap barely used confirms no pressure.'],
      ['Disk I/O bottleneck. Load is high.', false, 'wa is 0.0. Load is explained by runnable tasks on busy CPUs.'],
      ['The load average is meaningless on Linux.', false, 'It is meaningful when compared with core count and CPU state, as here.'],
    ],
    steps: 'CPU 97% busy and load ≈ 1.2 per core → CPU bound. Next: `ps --sort=-%cpu`, check recent deploys and request rate.',
    evidence: '`91.0 us`, `0.0 wa`, swap 8 MiB used.', mistakes: 'Reading the "free" column.', interview: '"Busy CPUs, no I/O wait, no swap: CPU saturation. I find the process and what changed."', related: ['infra.resources'],
  }),
  mcq({
    id: 'mock-a2', module: M, level: adv, topic: 'Disk vs inode', title: 'Space is free but writes fail', multi: true,
    prompt: `Writes to \`/data\` fail with "No space left on device". \`df -h /data\` shows 62% used. Select **all** checks or conclusions that make sense.`,
    opts: [
      ['Run `df -i /data` to check inode exhaustion.', true, 'Inodes are a separate limit and match this symptom.'],
      ['Check for deleted-but-open files with `lsof +L1`, which still hold blocks.', true, 'Space held by deleted open files is not visible in file listings. It can show up as a df vs du mismatch.'],
      ['Check for a per-user or project quota on the filesystem.', true, 'A quota can produce this error while the filesystem is not full.'],
      ['The disk is definitely full; extend the volume.', false, 'df shows 62%, so block capacity is not the proven cause.'],
      ['Run `rm -rf /data/*` to free space.', false, 'Destructive and unsupported by evidence.'],
    ],
    steps: 'With free blocks, suspect inodes, quota, or reserved space. Verify read-only before changing anything.',
    evidence: '62% used with ENOSPC.', mistakes: 'Only using `df -h`.', interview: '"ENOSPC with free blocks: inodes, quotas, open deleted files."', related: ['infra.resources'],
  }),
  mcq({
    id: 'mock-a3', module: M, level: adv, topic: 'DNS/TCP/TLS/HTTP', title: 'Locate the failing layer', multi: true,
    prompt: `Three clients call the same API. Select **all** correct inferences.

\`\`\`
Client 1: curl: (6) Could not resolve host: api.corp.example
Client 2: curl: (28) Connection timed out after 5001 ms   (resolves to 10.1.4.9)
Client 3: HTTP/1.1 503 Service Unavailable, from the load balancer
\`\`\``,
    opts: [
      ['Client 1 failed before any connection; check the resolver or record for that client.', true, 'DNS failure is the first layer.'],
      ['Client 2 reached name resolution but TCP packets get no answer: firewall/security group, route or a down host are candidates.', true, 'A timeout is a drop, not a refusal.'],
      ['Client 3 proves the network path works, and the problem is behind the load balancer (no healthy backends or overload).', true, 'An HTTP response means DNS, TCP and TLS worked.'],
      ['Client 2 proves the application process crashed.', false, 'A timeout does not identify the process state.'],
      ['All three show the same fault, so one fix will work.', false, 'They fail at three different layers.'],
    ],
    steps: 'Map each message to DNS, TCP, TLS or HTTP.', evidence: 'curl exit codes 6 and 28, HTTP 503.', mistakes: 'Collapsing different failures into "API down".', interview: '"Resolve, connect, handshake, respond. Each error maps to one layer."', related: ['infra.network'],
  }),
  mcq({
    id: 'mock-a4', module: M, level: adv, topic: '502/503/504', title: 'Gateway status codes', multi: true,
    prompt: `Users of a service behind a reverse proxy see a mix of 502, 503 and 504. Select **all** correct interpretations.`,
    opts: [
      ['504 suggests the proxy waited for the upstream until its timeout expired, so the upstream is slow or hung.', true, 'Gateway timeout.'],
      ['502 suggests the proxy got an invalid response or the connection was closed or reset by the upstream.', true, 'Bad gateway. An upstream crash mid-request is a classic cause.'],
      ['503 can mean no healthy upstream is available, overload shedding or maintenance mode.', true, 'Service unavailable.'],
      ['All three always mean the proxy itself is broken.', false, 'They usually describe the upstream relationship.'],
      ['All three are 4xx client errors.', false, '5xx is server side.'],
    ],
    steps: 'Compare proxy and upstream logs by time. Check upstream health, restarts and timeouts.', evidence: 'The three status codes.', mistakes: 'Restarting the proxy first.', interview: '"502 invalid or closed, 503 none available, 504 too slow."', related: ['infra.network'],
  }),
  mcq({
    id: 'mock-a5', module: M, level: adv, topic: 'Metrics/logs/traces', title: 'Choose the evidence',
    prompt: `Checkout p99 latency doubled. Error rate is flat. You need to know **which downstream call** adds the time for slow requests. What is the best primary evidence?`,
    opts: [
      ['Distributed traces of slow checkout requests, to compare span durations.', true, 'Traces attribute latency along the request path.'],
      ['The CPU graph of the checkout hosts.', false, 'Saturation is one hypothesis. It does not tell you which call is slow.'],
      ['A count of ERROR log lines.', false, 'Error rate is flat. The slowness may not log errors.'],
      ['The uptime metric.', false, 'The service is up.'],
    ],
    steps: 'Metrics tell when, traces tell where, logs tell what.', evidence: 'Flat error rate, slow requests, "which call".', mistakes: 'Using logs for latency attribution.', interview: '"Traces show where the time goes."', related: ['infra.observability'],
  }),
  mcq({
    id: 'mock-a6', module: M, level: adv, topic: 'SQL join aggregation', title: 'Aggregate at the right grain',
    prompt: `Order 1001 (TotalAmount 100) has 4 OrderItems rows. What does this return for that order?

\`\`\`sql
SELECT o.OrderID, SUM(o.TotalAmount) AS Total
FROM Orders o JOIN OrderItems oi ON oi.OrderID = o.OrderID
WHERE o.OrderID = 1001 GROUP BY o.OrderID;
\`\`\``,
    opts: [
      ['400, because the order row is repeated once per item.', true, 'One-to-many join fan-out multiplies the order-level amount.'],
      ['100, because GROUP BY collapses duplicates.', false, 'GROUP BY aggregates after the repeat; SUM adds all four copies.'],
      ['4, the count of items.', false, 'SUM(TotalAmount) is not a count.'],
      ['An error because of mixing tables.', false, 'The query is valid.'],
    ],
    steps: 'Four joined rows × 100.', evidence: '4 items for the order.', mistakes: 'Assuming GROUP BY dedupes.', interview: '"The join repeats the order row per item, so the sum is inflated."', related: ['sql.schema'],
  }),
  mcq({
    id: 'mock-a7', module: M, level: adv, topic: 'NULL semantics', title: 'COUNT and NULL', multi: true,
    prompt: `\`Incidents\` has 20 rows. \`ResolvedAt\` is NULL in 5 of them. Select **all** correct statements.`,
    opts: [
      ['`COUNT(*)` returns 20.', true, 'COUNT(*) counts rows.'],
      ['`COUNT(ResolvedAt)` returns 15.', true, 'NULLs are skipped.'],
      ['`WHERE ResolvedAt = NULL` returns the 5 open incidents.', false, 'Comparisons with NULL are unknown, so no rows are returned. Use IS NULL.'],
      ['`WHERE ResolvedAt IS NULL` returns the 5 open incidents.', true, 'IS NULL is the correct test.'],
      ['`AVG(DATEDIFF(MINUTE, CreatedAt, ResolvedAt))` includes the 5 open incidents as 0.', false, 'DATEDIFF with NULL is NULL, and AVG ignores NULLs; they are excluded, not zero.'],
    ],
    steps: 'COUNT(*) rows, COUNT(col) non-NULL, IS NULL for tests, aggregates ignore NULL.', evidence: '5 NULLs out of 20.', mistakes: '`= NULL`.', interview: '"NULL is unknown. IS NULL, and COUNT(col) skips it."', related: ['sql.schema'],
  }),
  mcq({
    id: 'mock-a8', module: M, level: adv, topic: 'Blocking vs deadlock', title: 'Interpret lock evidence',
    prompt: `Evidence: session 71 \`blocking_session_id = 64\`, wait \`LCK_M_U\` for 9 minutes. Session 64 is sleeping with \`open_transaction_count = 1\`. No error 1205 anywhere. Best conclusion?`,
    opts: [
      ['Blocking with a likely head blocker (64) that holds an open transaction. Find out why it has not committed before considering KILL.', true, 'One-way wait, no cycle, no 1205.'],
      ['A deadlock; SQL Server will resolve it automatically soon.', false, 'There is no cycle and no victim. The wait has lasted 9 minutes.'],
      ['A network problem between client and server.', false, 'The evidence is inside the lock manager.'],
      ['Need more memory.', false, 'Not supported.'],
    ],
    steps: 'Head blocker, last statement, owner, then decision.', evidence: 'blocking_session_id, open transaction, no 1205.', mistakes: 'Killing the waiting session 71.', interview: '"A blocking chain, not a cycle. Find the head blocker and why it is idle in a transaction."', related: ['sql.perf'],
  }),
  mcq({
    id: 'mock-a9', module: M, level: adv, topic: 'Transaction safety', title: 'Safe data changes', multi: true,
    prompt: `You must update 30 rows in a production table. Select **all** safe practices.`,
    opts: [
      ['Run a SELECT with the same WHERE first and confirm it returns about 30 rows.', true, 'Previews the blast radius.'],
      ['Use an explicit transaction and check `@@ROWCOUNT` before COMMIT, otherwise ROLLBACK.', true, 'A guard turns a mistake into a rollback.'],
      ['Wrap in TRY...CATCH and ROLLBACK in CATCH when `@@TRANCOUNT > 0`.', true, 'Prevents an open transaction after an error.'],
      ['Leave the transaction open while you check the results in the application for a few minutes.', false, 'A long-open transaction holds locks and blocks others.'],
      ['Omit WHERE and filter later in the application.', false, 'That updates every row.'],
    ],
    steps: 'Preview, transaction, guard, error handling, short duration.', evidence: 'Expected 30 rows.', mistakes: 'Leaving transactions open.', interview: '"Preview, guard, commit or roll back quickly."', related: ['sql.data'],
  }),
  mcq({
    id: 'mock-a10', module: M, level: adv, topic: 'Index trade-off', title: 'Index versus plan evidence',
    prompt: `A report query on \`Orders\` is slow. The plan shows a Clustered Index Scan, and the predicate is \`WHERE CONVERT(date, OrderDate) = '2026-03-01'\`. The table receives heavy inserts. What is the best next step?`,
    opts: [
      ["Rewrite the predicate as a range (`OrderDate >= '2026-03-01' AND OrderDate < '2026-03-02'`), then re-check the plan before deciding on any new index.", true, 'The function on the column prevents a seek. A new index has write cost on an insert-heavy table.'],
      ['Create several new indexes immediately.', false, 'Indexes slow inserts and may not help a non-sargable predicate.'],
      ['Add more CPU cores.', false, 'The plan shows a predicate issue, not a CPU shortage.'],
      ['Use `WITH (NOLOCK)` to make it faster.', false, 'NOLOCK allows dirty reads and does not fix a scan.'],
    ],
    steps: 'Fix sargability, measure, and only then consider an index.', evidence: 'CONVERT on the column, scan, heavy inserts.', mistakes: 'Index first.', interview: '"A function on the column blocks a seek. Rewrite first."', related: ['sql.perf'],
  }),
  mcq({
    id: 'mock-a11', module: M, level: adv, topic: 'SQL Server connection timeout', title: 'Connection timeout investigation', multi: true,
    prompt: `An application fails with "Connection Timeout Expired" when it connects to SQL Server since this morning. Select **all** sensible checks.`,
    opts: [
      ['Resolve the host name and test TCP reachability to the SQL port (default 1433) from the app host.', true, 'Separates DNS and network from the database engine.'],
      ['Check the SQL Server service state and error log, and look for failover or restart events.', true, 'The service may be down or restarting.'],
      ['Check recent firewall/security group, TLS certificate or credential changes.', true, 'Typical "since this morning" causes.'],
      ['Raise the command timeout to 30 minutes.', false, 'The failure is while connecting. A command timeout applies after connect.'],
      ['Rebuild all indexes.', false, 'Unrelated to connecting.'],
    ],
    steps: 'Name, port, service, TLS and credentials, changes.', evidence: '"Connection Timeout Expired".', mistakes: 'Query tuning for connection failures.', interview: '"I walk outward from the app host to the SQL service."', related: ['sql.perf'],
  }),
  mcq({
    id: 'mock-a12', module: M, level: adv, topic: 'Incident prioritisation', title: 'Which to handle first?',
    prompt: `Four items at 09:30:

1. Orders API 5xx at 22% for 6 minutes and rising; started right after a deploy.
2. Reporting dashboard 40 s slower than usual, internal users only, stable.
3. Backup job warning (1 of 7 nightly backups skipped), data is safe in other copies.
4. A staging cluster node is NotReady.

Which action is the best first step?`,
    opts: [
      ['Item 1: confirm scope, check the deploy and prepare a rollback with approval.', true, 'Highest customer impact, worsening, with a likely recent change.'],
      ['Item 2: it is the slowest in absolute terms.', false, 'Internal, stable.'],
      ['Item 3: data protection always comes first.', false, 'Worth tracking, but data is protected and nothing is degrading now.'],
      ['Item 4: infrastructure is broken.', false, 'Staging has no customer impact.'],
    ],
    steps: 'Rank by impact, trend, blast radius and availability of mitigation.', evidence: '22% and rising, tied to a deploy.', mistakes: 'Picking by label or by alphabet.', interview: '"Customer impact and trend decide the order."', related: ['incident.reasoning'],
  }),
];

// ---------- Section B: Bash ----------
export const BASH_FIXTURE = `2026-03-02T10:00:01Z INFO  payments charge ok id=1
2026-03-02T10:00:07Z ERROR payments gateway timeout id=2
2026-03-02T10:01:15Z WARN  payments slow response ms=2400
2026-03-02T10:01:30Z ERROR   payments   db connection reset
2026-03-02T10:02:00Z ERROR search index unavailable
this line is malformed
2026-03-02T10:02:31Z ERROR payments gateway timeout id=3

2026-03-02T10:03:00Z ERROR payments gateway timeout id=4
2026-03-02T10:04:00Z WARN  payments retry budget low`;

export const REF_REPORT = `#!/usr/bin/env bash
# usage: svc-report.sh LOGFILE SERVICE START END [THRESHOLD]
# Exit codes: 0 OK, 1 ERROR count >= THRESHOLD (default 3), 2 usage error, 3 file missing/unreadable
set -u

usage() { echo "usage: $0 LOGFILE SERVICE START END [THRESHOLD]" >&2; }

if [[ $# -lt 4 || $# -gt 5 ]]; then usage; exit 2; fi
file=$1 svc=$2 start=$3 end=$4 threshold=\${5:-3}

if ! [[ "$threshold" =~ ^[0-9]+$ ]]; then
  echo "error: THRESHOLD must be a non-negative integer" >&2
  exit 2
fi
if [[ ! -f "$file" || ! -r "$file" ]]; then
  echo "error: cannot read '$file'" >&2
  exit 3
fi

read -r errors warns malformed < <(awk -v svc="$svc" -v s="$start" -v e="$end" '
  NF == 0 { next }
  NF < 3 || $1 !~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9:]+Z$/ || ($2 != "INFO" && $2 != "WARN" && $2 != "ERROR") { bad++; next }
  $3 != svc { next }
  $1 < s || $1 >= e { next }
  $2 == "ERROR" { err++ }
  $2 == "WARN"  { warn++ }
  END { print err + 0, warn + 0, bad + 0 }
' "$file")

status=OK
if (( errors >= threshold )); then status=BREACH; fi
echo "service=$svc errors=$errors warns=$warns malformed=$malformed threshold=$threshold status=$status"
if [[ "$status" == BREACH ]]; then exit 1; fi
exit 0
`;

export const BASH_TESTS = [
  { name: 'T1 breach', args: ['LOG', 'payments', '2026-03-02T10:00', '2026-03-02T10:03', '3'], exit: 1, out: 'service=payments errors=3 warns=1 malformed=1 threshold=3 status=BREACH' },
  { name: 'T2 below threshold', args: ['LOG', 'payments', '2026-03-02T10:00', '2026-03-02T10:03', '5'], exit: 0, out: 'service=payments errors=3 warns=1 malformed=1 threshold=5 status=OK' },
  { name: 'T3 end exclusive window', args: ['LOG', 'payments', '2026-03-02T10:00', '2026-03-02T10:02', '3'], exit: 0, out: 'service=payments errors=2 warns=1 malformed=1 threshold=3 status=OK' },
  { name: 'T4 no matching service', args: ['LOG', 'inventory', '2026-03-02T10:00', '2026-03-02T11:00', '3'], exit: 0, out: 'service=inventory errors=0 warns=0 malformed=1 threshold=3 status=OK' },
  { name: 'T5 missing file', args: ['missing.log', 'payments', 'a', 'b'], exit: 3, out: '(stderr message)' },
  { name: 'T6 too few arguments', args: ['LOG', 'payments'], exit: 2, out: '(usage on stderr)' },
  { name: 'T7 bad threshold', args: ['LOG', 'payments', 'a', 'b', 'abc'], exit: 2, out: '(error on stderr)' },
  { name: 'T8 empty file', args: ['EMPTY', 'payments', 'a', 'b', '1'], exit: 0, out: 'errors=0 warns=0 malformed=0' },
  { name: 'T9 filename with spaces', args: ['"my app.log"', 'payments', '2026-03-02T10:00', '2026-03-02T10:03', '3'], exit: 1, out: 'same as T1' },
];

const B = rubric({
  id: 'mock-b1', module: M, level: adv, topic: 'Bash service report', title: 'Service health log report', minutes: 25,
  prompt: `Write \`svc-report.sh LOGFILE SERVICE START END [THRESHOLD]\`.

The log has lines like \`2026-03-02T10:00:07Z ERROR payments gateway timeout id=2\` (timestamp, level INFO/WARN/ERROR, service, free text). Fields can be separated by **several spaces**, there can be blank lines and malformed lines.

Requirements:
1. Count ERROR and WARN lines for SERVICE with START <= timestamp < END (ISO strings compare as text).
2. Skip blank lines silently. Count other malformed lines (not "timestamp LEVEL service ...") and report the number but do not crash.
3. THRESHOLD (default 3): breach if the ERROR count is >= THRESHOLD.
4. Print one line: \`service=NAME errors=N warns=N malformed=N threshold=T status=OK|BREACH\`.
5. Exit codes (document in a comment): **0** OK, **1** breach, **2** usage error (wrong argument count or non-integer THRESHOLD), **3** file missing or unreadable.
6. Must work for an empty file, a service with no matches, and file names containing spaces. No network calls.

Sample fixture (\`payments.log\`):

\`\`\`log
${BASH_FIXTURE}
\`\`\`

Test cases (expected results are shown after submission): T1 to T9.`,
  parts: [{
    id: 'script', label: 'svc-report.sh', input: 'code', lang: 'bash', placeholder: '#!/usr/bin/env bash\n',
    criteria: [
      crit('usage', 'Validates argument count (4 or 5) and exits 2', 2, { all: [/exit\s+2/], any: [/\$#\s*(-lt|-gt|-ne|<|>|!=)/, /\(\(\s*\$#\s*(<|>|!=)/] }, 'Check `$#` is 4 or 5; exit 2 with usage on stderr.', 'objective'),
      crit('thr', 'Validates THRESHOLD as an integer (default 3)', 2, { all: [/\$\{5:-3\}|threshold=\$\{5:-3\}|:-3\b|=3\b/], any: [/=~\s*\^?\[0-9\]\+/, /\[\[:digit:\]\]/, /\[0-9\]/] }, 'Default 3 with `${5:-3}` and validate with `[[ $t =~ ^[0-9]+$ ]]`.', 'objective'),
      crit('file', 'Checks the file is readable and exits 3', 2, { all: [/exit\s+3/], any: [/-r\s+"?\$/, /-f\s+"?\$/, /-e\s+"?\$/] }, 'Test `[[ -r "$file" ]]` and exit 3 if not.', 'objective'),
      crit('quote', 'Quotes the filename and the service (spaces)', 2, { any: [/"\$\{?(file|logfile|log|1)\}?"/i], none: [/\bawk\b[^\n]*\s\$\{?file\}?\s*$/m] }, 'Always write "$file". The test T9 uses "my app.log".', 'objective'),
      crit('window', 'Applies start inclusive and end exclusive on the timestamp', 3, { all: [/>=/, /<(?!=)/], any: [/\$1\s*<\s*\w+/, /\$1\s*>=\s*\w+/, /start/i] }, 'Filter with `$1 >= start && $1 < end`.', 'objective'),
      crit('count', 'Counts ERROR and WARN separately for the service', 3, { all: [/ERROR/, /WARN/], any: [/\$3\s*==\s*\w+/, /\$3\s*!=\s*\w+/, /svc|service/i] }, 'Count each level for the matching service only.', 'objective'),
      crit('malformed', 'Counts malformed lines and skips blanks', 3, { any: [/malformed/i, /bad\+\+/, /invalid/i, /NF\s*(<|==)\s*[03]/] }, 'Detect malformed lines (NF < 3, bad level or timestamp) and count them. Skip blank lines.', 'objective'),
      crit('whitespace', 'Tolerates repeated whitespace (field splitting, not fixed columns)', 2, { any: [/\bawk\b/, /read\s+-r\s+\w+\s+\w+\s+\w+/, /tr\s+-s/] , none: [/cut\s+-c/] }, 'Use awk default field splitting or `read` so several spaces do not break parsing.', 'objective'),
      crit('empty', 'Prints 0 for empty/no-match input (no empty output)', 2, { any: [/\+\s*0/, /:-0/, /\|\|\s*true/, /=0\b/, /printf/, /\$\{?\w+:-0\}?/] }, 'Print 0, not blank, when nothing matches (`print err+0`).', 'objective'),
      crit('threshold', 'Compares errors >= threshold and sets status', 2, { any: [/-ge\s+"?\$/, /\(\(\s*\$?\{?\w+\}?\s*>=\s*\$?\{?\w+/], all: [/BREACH/] }, 'Use a numeric comparison and print `status=BREACH` or `OK`.', 'objective'),
      crit('exit', 'Exit 1 for a breach and 0 for OK', 2, { all: [/exit\s+1|return\s+1/], any: [/exit\s+0|exit\s*$|exit\s+\$/m, /exit\s+0/] }, 'Exit 1 on BREACH and 0 otherwise.', 'objective'),
      crit('summary', 'Summary line has all fields', 2, { all: [/service=/, /errors=/, /warns=/, /malformed=/, /threshold=/, /status=/] }, 'Print `service=... errors=... warns=... malformed=... threshold=... status=...`.', 'objective'),
      crit('stderr', 'Error messages go to stderr', 1, { any: [/>&2/] }, 'Use `>&2` for errors.', 'style'),
      crit('doc', 'Documents the exit codes in a comment', 1, { raw: true, any: [/#[^\n]*(exit|code)[^\n]*0/i] }, 'Add a comment listing the exit codes.', 'style'),
      crit('safe', 'No eval, no unquoted command construction', 1, { none: [/\beval\b/] }, 'Do not use eval.', 'style'),
    ],
    reference: { lang: 'bash', text: REF_REPORT },
  }],
  steps: 'Validate arguments → validate the file → one awk pass that skips blanks, counts malformed lines, filters service and window, counts levels → print the summary → exit by status.',
  evidence: 'The fixture has repeated spaces (line 4), a malformed line, a blank line and another service. Tests T1 to T9 are listed with expected exit codes.',
  mistakes: 'Fixed-column `cut`. Using `grep -c` for each level and missing the window. Unquoted `$file`. Exiting 1 for usage errors. Printing nothing for empty files.',
  interview: '"Validate input, one awk pass for window, service and levels, count malformed lines, print one summary line, and use documented exit codes."',
  related: ['bash.basics', 'bash.text', 'bash.safety'],
});

B.tests = BASH_TESTS;
B.fixture = { name: 'payments.log', text: BASH_FIXTURE };

// ---------- Section C: SQL Server ----------
const C = rubric({
  id: 'mock-c1', module: M, level: adv, topic: 'T-SQL incidents report', title: 'Incident counts per service by severity', minutes: 25,
  prompt: `Schema (fictional):

\`\`\`
Customers(CustomerID, CustomerName, Region)
Orders(OrderID, CustomerID, OrderDate, Status, TotalAmount)
OrderItems(OrderItemID, OrderID, ProductID, Quantity, UnitPrice)
Incidents(IncidentID, ServiceName, Severity, Status, CreatedAt, ResolvedAt)
\`\`\`
Severity values: \`'SEV1'\`, \`'SEV2'\`, \`'SEV3'\`. There is **no Services table**. A service exists if it ever appears in \`Incidents\`.

**Part 1.** Write a T-SQL query for the window \`@From <= CreatedAt < @To\` that returns one row per service with: \`ServiceName\`, \`Sev1\`, \`Sev2\`, \`Sev3\`, \`Total\`. Requirements:
- Include services that have **zero** incidents in the window (all counts 0).
- Do not inflate counts (one row per incident counted once).
- Deterministic order: Total descending, then ServiceName ascending.
- Declare \`@From\` and \`@To\` as parameters/variables. Use T-SQL, not MySQL/PostgreSQL syntax.

**Part 2.** Users report that the incident dashboard that runs this query "sometimes hangs for minutes". Write 4 to 8 sentences on how you would investigate **using evidence**, and what you would not do.`,
  parts: [
    {
      id: 'sql', label: 'Part 1: T-SQL query', input: 'code', lang: 'sql', placeholder: 'DECLARE @From datetime2 = ...',
      criteria: [
        crit('params', 'Declares @From and @To (or parameters) and uses them', 2, { all: [/@from/i, /@to/i] }, 'Use `@From` and `@To` variables.', 'objective'),
        crit('services', 'Builds the list of services from Incidents (DISTINCT / GROUP BY)', 3, { any: [/select\s+distinct\s+\w*\.?servicename/i, /\(\s*select\s+servicename\s+from\s+incidents\s+group\s+by\s+servicename/i, /with\s+\w+\s+as\s*\(\s*select\s+distinct\s+servicename/i] }, 'Derive services from `SELECT DISTINCT ServiceName FROM Incidents` (no Services table).', 'objective'),
        crit('left', 'LEFT JOIN from services to incidents', 3, { all: [/left\s+(outer\s+)?join/i] }, 'Use LEFT JOIN so services with no incidents remain.', 'objective'),
        crit('onfilter', 'Date window in the ON clause (not WHERE), start inclusive, end exclusive', 4, { all: [/createdat\s*>=\s*@from/i, /createdat\s*<\s*@to/i], none: [/where[^;]*createdat\s*(>=|<|between)/i, /createdat\s+between/i, /createdat\s*<=\s*@to/i] }, 'Put `CreatedAt >= @From AND CreatedAt < @To` in the LEFT JOIN `ON`. In WHERE it removes the zero rows. Also avoid BETWEEN/<= for the end.', 'objective'),
        crit('cond', 'Counts per severity with conditional aggregation', 3, { all: [/sev1/i, /sev2/i, /sev3/i], any: [/count\s*\(\s*case/i, /sum\s*\(\s*case/i, /pivot/i] }, 'Use `COUNT(CASE WHEN i.Severity = \'SEV1\' THEN 1 END)` (or SUM(CASE ...)).', 'objective'),
        crit('nullsafe', 'Counts the incident key (not COUNT(*)) so unmatched rows count as 0', 3, { any: [/count\s*\(\s*\w+\.incidentid\s*\)/i, /count\s*\(\s*case/i, /sum\s*\(\s*case[^)]*then\s+1\s+else\s+0/i], none: [/count\s*\(\s*\*\s*\)\s+as\s+total/i] }, '`COUNT(*)` would count the NULL-extended row as 1. Use `COUNT(i.IncidentID)`.', 'objective'),
        crit('group', 'GROUP BY service', 2, { all: [/group\s+by[\s\S]*servicename/i] }, 'GROUP BY ServiceName.', 'objective'),
        crit('order', 'ORDER BY Total DESC, ServiceName ASC', 3, { any: [/order\s+by[\s\S]*(total|count\s*\([^)]*\))\s+desc\s*,\s*[\w.]*servicename/i] }, 'Add the tiebreaker: `ORDER BY Total DESC, ServiceName`.', 'objective'),
        crit('tsql', 'T-SQL only (no LIMIT / NOW())', 1, { none: [/\blimit\s+\d+/i, /\bnow\s*\(\s*\)/i] }, 'Do not use LIMIT or NOW() in SQL Server.', 'style'),
      ],
      reference: { lang: 'sql', text: `DECLARE @From datetime2 = '2026-03-01', @To datetime2 = '2026-03-08';

SELECT s.ServiceName,
       COUNT(CASE WHEN i.Severity = 'SEV1' THEN 1 END) AS Sev1,
       COUNT(CASE WHEN i.Severity = 'SEV2' THEN 1 END) AS Sev2,
       COUNT(CASE WHEN i.Severity = 'SEV3' THEN 1 END) AS Sev3,
       COUNT(i.IncidentID)                              AS Total
FROM (SELECT DISTINCT ServiceName FROM Incidents) AS s
LEFT JOIN Incidents AS i
       ON i.ServiceName = s.ServiceName
      AND i.CreatedAt >= @From
      AND i.CreatedAt <  @To          -- window in ON keeps services with zero rows
GROUP BY s.ServiceName
ORDER BY Total DESC, s.ServiceName;

-- Equivalent alternatives: a CTE for the distinct services; SUM(CASE WHEN ... THEN 1 ELSE 0 END);
-- a PIVOT. A WHERE-based filter is wrong because it removes the zero-incident services.` },
    },
    {
      id: 'investigate', label: 'Part 2: investigation', input: 'text', minWords: 55,
      criteria: [
        crit('evidence', 'Evidence-first: capture while it hangs (DMV, blocking, waits, plan)', 4, { any: [/dm_exec_requests/i, /blocking/i, /wait (type|stat)/i, /sp_whoisactive/i, /extended events/i, /execution plan/i, /query store/i, /statistics io/i], atLeast: 2 }, 'Name evidence: `sys.dm_exec_requests` for blocking and waits, Query Store, and the actual plan.'),
        crit('block', 'Separates blocking (lock waits) from a slow plan / resources', 3, { any: [/blocking/i, /lock/i, /head blocker/i], all: [/(plan|index|scan|statistics|cpu|io|parameter)/i] }, 'Distinguish lock waits (blocking) from a slow plan or resource waits.'),
        crit('compare', 'Compares when it is fast vs when it hangs (time correlation, changes)', 2, { any: [/compare/i, /when it (is|was) fast/i, /correlat/i, /time window/i, /baseline/i, /recent change/i, /sometimes/i] }, 'Compare the hanging runs with the normal runs.'),
        crit('safe', 'Safe: no KILL/NOLOCK/index changes without evidence and approval', 3, { any: [/not (kill|add|create|use)/i, /avoid/i, /without evidence/i, /approval/i, /would not/i, /before (killing|changing)/i, /read.?only/i] }, 'Say what you would not do: blind KILL, NOLOCK, or adding indexes without evidence.', 'safety'),
        crit('verify', 'Plans verification after a fix', 2, { any: [/verif/i, /confirm/i, /re-?run/i, /after (the )?(fix|change)/i, /monitor/i] }, 'State how you verify improvement.'),
      ],
      reference: { text: 'I would capture evidence while a hang is happening, not afterwards: query sys.dm_exec_requests for blocking_session_id, wait_type and wait_time for the dashboard session, and check sys.dm_tran_locks if a lock wait appears. If there is a head blocker, I look at its open transaction and last statement and talk to the owner before any KILL. If there is no blocking, I look at the actual execution plan and Query Store for a plan change or high duration, plus STATISTICS IO, and compare the slow runs with the fast runs, including time of day and recent changes. The cause might be a lock wait, a plan regression after stale statistics or parameter sniffing, or resource waits. I would not use NOLOCK, kill sessions or create indexes without evidence and approval. After a fix I re-run the dashboard query and compare duration and reads with the baseline.' },
    },
  ],
  steps: 'Services come from DISTINCT ServiceName. LEFT JOIN with the date window in ON. Conditional counts on severity. COUNT(i.IncidentID) so the NULL-extended row counts as 0. Deterministic order. Part 2: evidence first.',
  evidence: 'The "no Services table" note and the requirement to include zero-incident services point to a LEFT JOIN with the filter in ON.',
  mistakes: 'Date filter in WHERE. COUNT(*). BETWEEN or <= for the end of a datetime window. Joining Incidents to Incidents on all rows (inflation). LIMIT/NOW.',
  interview: '"Distinct services LEFT JOIN incidents with the window in ON, conditional counts, deterministic order. For the hang I capture blocking and plan evidence while it happens."',
  related: ['sql.schema', 'sql.perf'],
});

// ---------- Section D: Kubernetes ----------
const D = rubric({
  id: 'mock-d1', module: M, level: adv, topic: 'Kubernetes incident bundle', title: 'inventory-api rollout incident', minutes: 25,
  prompt: `Namespace \`retail\`. A new revision of \`inventory-api\` was rolled out 25 minutes ago. Customers see slow or failing stock checks (about 7% errors). This is the fictional evidence bundle.

\`\`\`
$ kubectl get deploy inventory-api -n retail
NAME            READY   UP-TO-DATE   AVAILABLE   AGE
inventory-api   2/4     2            2           41d

$ kubectl rollout history deploy/inventory-api -n retail
REVISION  CHANGE-CAUSE
7         image 1.9.3
8         image 1.10.0, resources/probes updated

$ kubectl get pods -n retail -l app=inventory-api
NAME                              READY  STATUS            RESTARTS      NODE
inventory-api-6b7c9-aaa11         1/1    Running           0             node-1   (rev 7)
inventory-api-6b7c9-bbb22         1/1    Running           0             node-2   (rev 7)
inventory-api-79d4f-ccc33         0/1    CrashLoopBackOff  6 (45s ago)   node-3   (rev 8)
inventory-api-79d4f-ddd44         0/1    Running           2 (3m ago)    node-2   (rev 8)

$ kubectl describe pod inventory-api-79d4f-ccc33   (excerpt)
    Last State:   Terminated  Reason: OOMKilled  Exit Code: 137
    Limits:       memory: 256Mi        Requests: memory: 256Mi, cpu: 250m
    Readiness:    http-get :8080/ready delay=5s timeout=1s period=5s
    Liveness:     http-get :8080/healthz delay=5s timeout=1s period=10s failure=3

$ kubectl describe pod inventory-api-79d4f-ddd44   (Events)
  Warning  Unhealthy  Liveness probe failed: Get "http://10.2.3.7:8080/healthz": context deadline exceeded
  Warning  Unhealthy  Readiness probe failed: HTTP probe failed with statuscode: 503
  Normal   Killing    Container inventory-api failed liveness probe, will be restarted

$ kubectl logs inventory-api-79d4f-ddd44 --tail=4
INFO  warming cache: loaded 640000 of 2400000 keys
INFO  warming cache: loaded 1120000 of 2400000 keys
WARN  db pool: wait 4200ms for connection (max 20)
INFO  warming cache: loaded 1500000 of 2400000 keys

$ kubectl get endpoints inventory-api -n retail
NAME            ENDPOINTS
inventory-api   10.2.1.5:8080,10.2.2.9:8080         (only the two rev-7 Pods)

$ kubectl describe resourcequota retail-quota -n retail
limits.memory   7680Mi / 8Gi
requests.cpu    3250m  / 4

$ kubectl top node
node-2   CPU 71%   MEMORY 88%
node-3   CPU 45%   MEMORY 62%
\`\`\`
Answer all four parts. Do **not** present an unsupported root cause as certain.`,
  parts: [
    {
      id: 'failure', label: '1. Most likely immediate failure (with evidence)', input: 'text', minWords: 40,
      criteria: [
        crit('oom', 'Cites OOMKilled/137 at a 256Mi limit for the new revision', 3, { any: [/oom/i, /137/, /256\s*mi/i, /memory limit/i] }, 'Cite the OOMKilled event (exit 137, limit 256Mi) on a rev-8 Pod.', 'objective'),
        crit('probe', 'Cites liveness/readiness failures during slow cache warmup (timeout 1s, delay 5s)', 3, { any: [/liveness/i, /readiness/i, /probe/i], all: [/(warm|cache|startup|slow start|timeout|delay)/i] }, 'Tie the probe failures to the cache warmup and short probe timing.', 'objective'),
        crit('scope', 'Recognises rev-8 Pods fail while rev-7 serves (limited, partial impact)', 2, { any: [/rev(ision)?[\s-]*(7|8)/i, /old (pods|revision)/i, /new (pods|revision)/i, /1\.10\.0/, /two pods/i, /partial/i] }, 'Note that only the new revision fails and the two old Pods still serve.', 'reasoning'),
        crit('hedge', 'Uses hedged language and mentions competing factors (DB pool, memory sizing)', 2, { any: [/likely|probably|suggests|appears|consistent with|hypothes/i], all: [/(db|database|pool|memory)/i] }, 'Use hedged language and mention competing factors such as the DB pool wait.', 'reasoning'),
      ],
      reference: { text: 'The most likely immediate failure is that the revision-8 Pods cannot become stable: ccc33 was OOMKilled (exit 137) at its 256Mi memory limit, and ddd44 is failing liveness and readiness probes (1s timeout, 5s initial delay) while it is still warming a 2.4M-key cache, so the kubelet kills it. Only the two revision-7 Pods are in the endpoints, so the service is running at half capacity, which fits the 7% errors. The evidence is consistent with a revision that changed resources and probes, but the DB pool wait of 4.2 s suggests a second factor that could slow the warmup, so I would call this likely, not proven.' },
    },
    {
      id: 'cmds', label: '2. Next three evidence-gathering commands (and what each proves)', input: 'text', minWords: 40,
      criteria: [
        crit('prev', 'kubectl logs --previous for a rev-8 Pod', 3, { any: [/logs[^\n]*--previous|logs[^\n]*-p\b/i] }, 'Read `kubectl logs <pod> --previous` to see the last moments before the kill.', 'objective'),
        crit('diff', 'rollout history --revision=7 vs 8 (diff limits, probes, env, pool)', 3, { any: [/rollout\s+history[^\n]*--revision/i, /revision\s*=?\s*(7|8)/i, /diff/i] }, 'Diff revisions 7 and 8 with `kubectl rollout history deploy/inventory-api --revision=8`.', 'objective'),
        crit('top', 'kubectl top pod / metrics or node memory, or describe node/events', 2, { any: [/kubectl\s+top/i, /describe\s+node/i, /get\s+events/i, /memory (usage|trend)/i, /metrics?/i] }, 'Add `kubectl top pod`, events or a metrics query to see memory use.', 'objective'),
        crit('prove', 'Says what each command would prove or rule out', 2, { any: [/prove/i, /rule out/i, /show/i, /confirm/i, /tell/i] }, 'For each command say what it proves or rules out.'),
        crit('readonly', 'Read-only; no delete/restart in this step', 2, { none: [/kubectl\s+delete\s+pod/i, /rollout\s+restart/i, /kubectl\s+drain/i] }, 'The evidence step should stay read-only.', 'safety'),
      ],
      reference: { text: '1) kubectl logs inventory-api-79d4f-ccc33 -n retail --previous: shows what the app did before the OOM kill (heap growth, cache warmup) and rules in or out an app error. 2) kubectl rollout history deploy/inventory-api -n retail --revision=8 (and 7): shows exactly which limits, probe timings, env or pool settings changed, to compare the revisions. 3) kubectl top pod -n retail (and kubectl get events --sort-by=.lastTimestamp): shows actual memory use against the 256Mi limit and the sequence of kills and probe failures; I would also check the DB pool and connection metrics with the DB owner.' },
    },
    {
      id: 'mitigation', label: '3. Safe mitigation (with blast radius and approval)', input: 'text', minWords: 40,
      criteria: [
        crit('rollback', 'Offers a reversible mitigation: pause/rollback to revision 7, or raise limits/probe timings via change', 3, { any: [/rollback|roll back|undo/i, /pause/i, /raise|increase|bump/i, /startup probe/i] }, 'Offer `kubectl rollout undo` (to rev 7) or a measured limit and startup probe change.', 'objective'),
        crit('blast', 'Blast radius: old Pods still serve; quota/node memory headroom limits raising limits (limits.memory 7680Mi/8Gi, node-2 88%)', 3, { any: [/quota/i, /7680/i, /node-2/i, /88\s*%/i, /headroom/i, /blast/i, /still serv/i, /capacity/i] }, 'Mention the quota (7680Mi/8Gi) and node-2 memory (88%) that limit raising limits.', 'safety'),
        crit('approval', 'Approval and communication', 2, { any: [/approv/i, /owner/i, /change (process|request)/i, /notify|inform|communicat/i] }, 'Say who approves and who is informed.', 'safety'),
        crit('nodisrupt', 'Avoids scaling or deleting blindly', 2, { any: [/not (scale|delete|restart)/i, /avoid/i, /would not/i, /do not/i, /rather than/i] }, 'State what you would not do, such as scaling out into a saturated DB or deleting Pods.', 'safety'),
      ],
      reference: { text: 'The smallest reversible mitigation is to roll back to revision 7 with the service owner approval (kubectl rollout undo deploy/inventory-api -n retail --to-revision=7), because rev-7 Pods are healthy and the failure started with revision 8. I would capture previous logs first, and tell stakeholders. Raising the memory limit instead is possible but constrained: limits.memory is already 7680Mi of 8Gi and node-2 is at 88% memory, so it needs the quota and node headroom checked first. I would not scale replicas up, since that adds DB connections to a pool that is already waiting, and I would not delete Pods because that destroys evidence. A follow-up change would add a startup probe and realistic limits tested in staging.' },
    },
    {
      id: 'verify', label: '4. How you verify recovery', input: 'text', minWords: 30,
      criteria: [
        crit('rollout', 'Rollout/replica state: all Pods Ready, endpoints list all Pods', 3, { any: [/rollout status/i, /ready/i, /endpoints?/i, /4\/4/, /available/i] }, 'Check `rollout status`, 4/4 Ready and the endpoints.', 'objective'),
        crit('user', 'User-facing metrics: error rate/latency back to baseline, held over time', 3, { any: [/error rate/i, /latency/i, /baseline/i, /synthetic/i, /for \d+\s*(min|minutes)/i, /hold/i] }, 'Verify from the user side: error rate and latency at baseline for a period.', 'objective'),
        crit('stable', 'No new restarts; memory below limit; DB pool wait normal', 2, { any: [/restart/i, /oom/i, /below (the )?limit/i, /pool/i] }, 'Check restarts stay flat, memory below limit and pool waits normal.', 'objective'),
      ],
      reference: { text: 'kubectl rollout status deploy/inventory-api -n retail completes, 4/4 pods Ready, and kubectl get endpoints lists all four addresses. Restart counts stay flat for 30 minutes with no new OOMKilled events and memory below the limit. From the user side, the stock-check error rate and p95 latency return to the baseline and hold, confirmed with a synthetic request, and the DB pool wait metric is normal.' },
    },
  ],
  steps: 'Confirmed: rev-8 Pods are OOMKilled or failing probes during cache warmup, rev-7 Pods serve, endpoints list two Pods, quota and node-2 memory are tight, the DB pool waits. Hypothesis: rev 8 reduced memory and set aggressive probe timings. Next evidence: previous logs, revision diff, memory metrics. Mitigation: pause or roll back with approval. Verify with rollout, restarts and user metrics.',
  evidence: 'OOMKilled 137 at 256Mi; probe failures during warmup; endpoints show only rev-7 Pods; limits.memory 7680Mi/8Gi; node-2 88% memory; DB pool wait.',
  mistakes: 'Declaring "memory leak" or "DB problem" as certain. Scaling out. Deleting Pods first. Ignoring that quota limits raising memory.',
  interview: '"Rev 8 Pods are being killed by OOM and by liveness failures during a slow cache warmup. Old Pods serve, so impact is partial. I would collect previous logs and the revision diff, then roll back with approval, and verify from the user side."',
  related: ['k8s.states', 'k8s.probes', 'k8s.rollout'],
});

// ---------- Section E: three written incident questions ----------
const rubricWritten = (id, extra) => [
  crit(`${id}-seq`, 'Correct sequencing (impact, evidence, hypotheses, action, verification)', 1, extra.seq, 'Order the steps: scope and impact, evidence, hypotheses, mitigation, verification.', 'reasoning'),
  crit(`${id}-evi`, 'Evidence-first reasoning (concrete sources, no guessed root cause)', 1, extra.evi, 'Name concrete evidence sources and avoid asserting a root cause.', 'reasoning'),
  crit(`${id}-scope`, 'Scope and impact awareness', 1, extra.scope, 'State who and what is affected, how much, since when.', 'reasoning'),
  crit(`${id}-safe`, 'Safety and blast-radius awareness', 1, extra.safe, 'Say what you avoid and how you limit risk and keep a rollback.', 'safety'),
  crit(`${id}-ver`, 'Verification', 1, extra.ver, 'Say how recovery is verified, using the same measure that showed the problem.', 'objective'),
  crit(`${id}-clear`, 'Clear, concise communication', 1, extra.clear, 'Use a structured, concise format with numbered steps or headings.', 'style'),
];

const E1 = rubric({
  id: 'mock-e1', module: M, level: adv, topic: 'Initial investigation', title: 'Intermittent 5xx with DB latency and pod restarts', minutes: 12,
  prompt: `The customer-facing application intermittently returns 5xx errors (about 4% of requests since 11:40 UTC). The database team reports higher query latency since about 11:35. Kubernetes shows several application Pods restarting since 11:45.

Write your **ordered first actions** and the **evidence** each one produces. Do not guess a root cause.\n\nGrading note: short, structured answers score better than long ones. Use numbered steps or the five headings, and aim for about 120 to 250 words.`,
  parts: [{
    id: 'a', label: 'Ordered first actions and evidence', input: 'text', minWords: 60, maxWords: 350,
    criteria: rubricWritten('e1', {
      seq: { any: [/\b(first|1[.)]|step 1)/i], all: [/(then|next|after|2[.)])/i] },
      evi: { any: [/--previous|previous logs?/i, /describe/i, /metric/i, /slow quer/i, /connection/i, /wait/i, /events?/i, /trace/i], atLeast: 2, none: [/\broot cause is\b/i, /\bit is (definitely|certainly)\b/i] },
      scope: { any: [/impact/i, /scope/i, /error rate/i, /which (endpoints|users|services)/i, /how many/i, /4\s*%/] },
      safe: { any: [/avoid/i, /not (restart|delete|scale|change)/i, /preserv/i, /blast radius/i, /read.?only/i, /approval/i, /before (restart|chang)/i] },
      ver: { any: [/verif/i, /confirm/i, /error rate (returns|back|drops)/i, /baseline/i, /recover/i] },
      clear: { any: [/^\s*(\d+[.)]|[-*•])/m, /impact:/i, /step\s*\d/i] },
    }),
    reference: { text: `1. Impact and scope (first 5 min): current 5xx rate and trend, affected endpoints and users, severity, start time 11:40 UTC. Evidence: error and latency dashboards.
2. Timeline: line up the DB latency rise (11:35), the first 5xx (11:40) and the first Pod restarts (11:45) on one axis and list changes (deploys, config, scaling, DB maintenance). The order tells me what could have caused what.
3. Pods (read-only): kubectl get pods, kubectl describe pod and kubectl logs --previous for restarting Pods: exit codes, OOMKilled, probe failures, connection errors.
4. Database with the DB owner: slow queries, active connections and pool saturation, blocking and waits for the same window.
5. Hypotheses, not conclusions: (a) DB slowness fails health checks and restarts Pods, (b) restarts cause reconnect storms that slow the DB, (c) a shared cause such as a change or network issue. Each predicts a different order of events.
6. Safety: no DB restarts, no blind scaling and no Pod deletion yet, since that destroys evidence and adds load. If a recent deploy matches the timeline, a rollback is the smallest reversible action, with approval.
7. Communicate: update stakeholders with impact, known facts, unknowns and the next update time. Verify any mitigation by 5xx rate, latency and restart count returning to baseline.` },
  }],
  steps: 'Impact → timeline → read-only Pod and DB evidence → competing hypotheses → safe action with approval → communication and verification.',
  evidence: 'DB latency started at 11:35, errors at 11:40, restarts at 11:45, so the order does not prove restarts caused the latency.',
  mistakes: 'Naming the DB or the Pods as the cause. Restarting first. Skipping the timeline.',
  interview: '"I scope impact, build a timeline of which moved first, collect read-only Pod and DB evidence, and keep hypotheses open."',
  related: ['incident.sequence', 'incident.reasoning'],
});

const E2 = rubric({
  id: 'mock-e2', module: M, level: adv, topic: 'Stakeholder update', title: 'Degradation for a subset of users', minutes: 10,
  prompt: `Fictional facts (all times UTC): since 15:10 about 12% of users in the EU region see failures when downloading invoices (HTTP 500). Other features and other regions are healthy. A storage-gateway config change was applied at 15:05. Error logs show timeouts to the object storage endpoint. You have **not** confirmed the cause. You paused further changes at 15:20. It is 15:30. A rollback of the gateway config is being considered and needs approval.

Write a concise update for stakeholders (managers, support leads).\n\nGrading note: short, structured answers score better than long ones. Use numbered steps or the five headings, and aim for about 120 to 250 words.`,
  parts: [{
    id: 'a', label: 'Stakeholder update', input: 'text', minWords: 50, maxWords: 300,
    criteria: rubricWritten('e2', {
      seq: { any: [/impact/i], all: [/(next|then|investigat|status)/i] },
      evi: { any: [/timeouts?/i, /15:05/, /config(uration)? change/i, /logs?/i, /evidence/i], all: [/(not (yet )?(confirmed|known)|unknown|suspect|do not (yet )?know|investigat)/i], none: [/\broot cause is\b/i, /(config|change)[^.]{0,25}(caused|broke)/i] },
      scope: { all: [/(12\s*%|one in eight|1 in 8)/i, /15:10/], any: [/EU/, /region/i] },
      safe: { any: [/paused/i, /approval/i, /rollback/i, /roll back/i, /no further changes/i, /risk/i] },
      ver: { any: [/verif/i, /confirm (recovery|that)/i, /monitor/i, /once (resolved|recovered)/i, /error rate/i] },
      clear: { any: [/next update/i], all: [/\b(1[5-9]|2[0-3]):[0-5]\d\b/] },
    }),
    reference: { text: `Impact: Since 15:10 UTC about 12% of users in the EU region get an error when downloading invoices. Other features and other regions are not affected.
Evidence: Errors are timeouts reaching our object storage. A storage-gateway configuration change was applied at 15:05, which is suspected but not confirmed. We do not yet know the cause.
Actions taken: At 15:20 we paused all further changes. The team is comparing the gateway settings with the previous version.
Current status: Investigating. Impact is stable, not growing. Support can tell affected users to retry in a few minutes; invoices are not lost.
Next step: If the comparison confirms the change, we will ask for approval to roll it back and then confirm recovery by checking the error rate and a test download. Next update at 16:00 UTC, or sooner if anything changes.` },
  }],
  steps: 'Five parts: impact, evidence, actions, status, next step with time. Facts and unknowns separated. No certainty about the cause.',
  evidence: 'The config change is a time-correlated suspect, not a proven cause.',
  mistakes: 'Saying "the change broke invoices". No next update time. Jargon for managers.',
  interview: '"Impact, evidence with unknowns, actions with times, status, next step and next update time."',
  related: ['comms.update'],
});

const E3 = rubric({
  id: 'mock-e3', module: M, level: adv, topic: 'Recovery and handover', title: 'Mitigated, but a dependency is still unhealthy', minutes: 12,
  prompt: `Fictional: after you scaled down a misbehaving batch job at 09:20 UTC, the API error rate fell from 11% to 1.5% (baseline 0.3%). The message-queue broker, which the batch job and two other services use, still reports 40% elevated publish latency and one unhealthy node. Your shift ends in 40 minutes.

Write: **(1) how you verify recovery**, **(2) your rollback/escalation criteria**, and **(3) handover notes** for the incoming engineer.\n\nGrading note: short, structured answers score better than long ones. Use numbered steps or the five headings, and aim for about 120 to 250 words.`,
  parts: [{
    id: 'a', label: 'Verification, criteria and handover', input: 'text', minWords: 60, maxWords: 400,
    criteria: rubricWritten('e3', {
      seq: { any: [/verif/i], all: [/(escalat|criteria|handover|hand over)/i] },
      evi: { any: [/error rate/i, /latency/i, /broker|queue/i, /node/i, /metric/i, /dashboard/i], atLeast: 2, none: [/\broot cause is\b/i, /\bfixed\b[^.]{0,15}\bcompletely\b/i] },
      scope: { any: [/impact/i, /1\.5\s*%/, /baseline/i, /two other services|other services/i, /affected/i] },
      safe: { any: [/blast radius/i, /do not (restart|scale|re-?enable)/i, /not (restart|re-?enable)/i, /approval/i, /avoid/i, /rollback/i, /re-?enabl/i] },
      ver: { any: [/for \d+\s*(min|minutes)/i, /hold/i, /baseline/i, /synthetic/i, /sustained/i, /back to/i] },
      clear: { any: [/handover/i, /^\s*(\d+[.)]|[-*•])/m, /next (check|step|update)/i], all: [/\b\d{1,2}:\d{2}\b/] },
    }),
    reference: { text: `1) Verification: recovery is partial, since 1.5% is still above the 0.3% baseline. I will watch API error rate and p95 latency plus a synthetic check for at least 30 minutes, and track broker publish latency and node health, comparing with the same hour last week.
2) Criteria: if the API error rate exceeds 3% for 10 minutes, or publish latency rises further, or a second broker node becomes unhealthy, I escalate to the incident commander and the broker on-call; rollback means keeping the batch job scaled down. I do not re-enable the batch job, restart broker nodes or scale anything until the broker owner agrees, because the broker is shared by two other services (blast radius).
3) Handover (UTC): 09:00 API errors 11%. 09:20 batch job scaled down (service owner approved). 09:35 errors 1.5%. Known: scaling down restored most traffic. Unknown: why the batch job misbehaved and why the broker node is unhealthy. Root cause not established. Open: broker node unhealthy, ticket with the broker team; batch job stays off. Next checks: error rate and broker latency at 10:00 and 10:30 on the API dashboard; next stakeholder update 10:00.` },
  }],
  steps: 'Partial recovery needs explicit verification and triggers. Keep the shared dependency safe. Handover with facts, unknowns, open items, times and instructions.',
  evidence: '1.5% vs 0.3% baseline, 40% elevated latency, one unhealthy broker node, shared by other services.',
  mistakes: 'Saying "resolved". Re-enabling the batch job. No triggers. No times in the handover.',
  interview: '"Recovery is partial, so I define what I watch, when I escalate, and I hand over facts, unknowns and instructions."',
  related: ['incident.mitigation', 'comms.audience'],
});

// ---------- Section F: spoken ----------
const F = spoken({
  id: 'mock-f1', module: M, level: adv, topic: 'Spoken explanation', title: 'Explain your Bash or Kubernetes solution',
  prompt: `Explain **either** your Bash report script (section B) **or** your Kubernetes diagnosis (section D) in **30 to 60 seconds** to a colleague who has not seen it. Cover the problem, the order of your steps, why you made that choice, and one trade-off or risk. Type the transcript of what you would say.

Local limit: this practice mode scores a typed transcript with a self-review. It does not record or evaluate audio. The real assessment may evaluate spoken delivery.`,
  hints: [], steps: 'Problem, approach, steps in order, trade-off, verification.',
  evidence: 'Transcript length and your own review against five criteria.', mistakes: 'Reading code aloud; no trade-off; no problem statement.', interview: '30 to 60 seconds is roughly 80 to 150 words.',
  related: ['spoken.method'], minutes: 5,
  modelAnswer: 'The problem was a service log with repeated spaces, blank and malformed lines, and I had to report errors and warnings for one service in a time window and signal a threshold breach. I validate the arguments and the file first and give them separate exit codes. Then one awk pass skips blank lines, counts malformed lines, filters the service and the window with start inclusive and end exclusive, and counts each level. I print one summary line and exit one on a breach. The trade-off is that comparing ISO timestamps as text is simple but assumes a fixed format, so malformed timestamps are counted and skipped. I tested an empty file, no matching service and a file name with spaces.',
});

export default {
  sections: [
    { id: 'A', title: 'A. Infrastructure & databases (MCQ)', blurb: '12 advanced questions, single and multiple select.', questions: A },
    { id: 'B', title: 'B. Bash technical challenge', blurb: 'One substantial scripting challenge.', questions: [B] },
    { id: 'C', title: 'C. SQL Server technical challenge', blurb: 'One T-SQL challenge with a follow-up.', questions: [C] },
    { id: 'D', title: 'D. Kubernetes technical challenge', blurb: 'One troubleshooting challenge with an evidence bundle.', questions: [D] },
    { id: 'E', title: 'E. Incident investigation & communication', blurb: 'Three written scenario questions.', questions: [E1, E2, E3] },
    { id: 'F', title: 'F. Spoken explanation', blurb: 'One short explanation prompt (typed transcript).', questions: [F] },
  ],
};
