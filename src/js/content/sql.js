import { mcq, order, rubric, crit } from './helpers.js';

const M = 'sql';

const SCHEMA = `Customers(CustomerID, CustomerName, Region)
Orders(OrderID, CustomerID, OrderDate, Status, TotalAmount)
OrderItems(OrderItemID, OrderID, ProductID, Quantity, UnitPrice)
Incidents(IncidentID, ServiceName, Severity, Status, CreatedAt, ResolvedAt)`;

export const SCHEMA_TEXT = SCHEMA;

export default {
  id: M, day: 1, title: 'SQL and T-SQL (SQL Server)', minutes: 90, difficulty: 'Practical to advanced', short: 'Joins, aggregation, transactions, connections, pooling, blocking, slow queries',
  objectives: [
    'Write SELECT, JOIN, GROUP BY, HAVING, CTE and subquery statements on the fictional schema.',
    'Avoid row multiplication, NULL traps and unsafe UPDATE/DELETE statements.',
    'Reason about SQL Server connection failures, pooling, login errors, blocking, deadlocks, log and resource problems, and slow queries from evidence.',
    'Separate generic SQL from T-SQL-specific syntax (TOP, GETDATE, ISNULL, TRY...CATCH, GO).',
  ],
  lessons: [
    {
      id: 'sql.schema', title: 'Schema, SELECT, joins and aggregation', minutes: 25,
      md: `
Fictional schema used throughout:

\`\`\`sql
${SCHEMA}
\`\`\`

A **primary key** uniquely identifies a row. A **foreign key** (\`Orders.CustomerID\`) references another table's key. **NULL** means unknown: \`NULL = NULL\` is not true, so use \`IS NULL\`.

\`\`\`sql
SELECT TOP (10) OrderID, TotalAmount            -- T-SQL: TOP. Generic SQL: LIMIT / FETCH FIRST
FROM Orders
WHERE Status = 'Paid' AND OrderDate >= '2026-01-01'
ORDER BY TotalAmount DESC, OrderID;              -- add a tiebreaker for deterministic order

SELECT c.CustomerName, COUNT(o.OrderID) AS OrderCount, SUM(o.TotalAmount) AS Revenue
FROM Customers AS c
LEFT JOIN Orders AS o ON o.CustomerID = c.CustomerID   -- LEFT keeps customers with no orders
GROUP BY c.CustomerID, c.CustomerName
HAVING SUM(o.TotalAmount) > 1000;                      -- HAVING filters groups, WHERE filters rows
\`\`\`

**Join cardinality:** joining Orders (1 row per order) to OrderItems (many per order) repeats each order once per item. Summing \`Orders.TotalAmount\` after that join **inflates** the total. Aggregate the many-side first (in a CTE or subquery), then join, or use \`COUNT(DISTINCT ...)\` when counting.

**COUNT(*)** counts rows. **COUNT(col)** skips NULLs. \`AVG\` and \`SUM\` ignore NULLs.

**A filter on the right table of a LEFT JOIN** placed in \`WHERE\` turns it into an inner join (NULL rows are removed). Put it in the \`ON\` clause to keep unmatched rows.

\`\`\`sql
WITH ItemTotals AS (
  SELECT OrderID, SUM(Quantity * UnitPrice) AS ItemSum
  FROM OrderItems GROUP BY OrderID
)
SELECT o.OrderID, o.TotalAmount, i.ItemSum
FROM Orders o JOIN ItemTotals i ON i.OrderID = o.OrderID
WHERE o.TotalAmount <> i.ItemSum;          -- find orders whose total does not match items
\`\`\`
`,
    },
    {
      id: 'sql.data', title: 'Modifying data safely: transactions and TRY...CATCH', minutes: 20,
      md: `
Before an \`UPDATE\` or \`DELETE\`, run the same \`WHERE\` as a \`SELECT\` and check the row count.

\`\`\`sql
BEGIN TRY
  BEGIN TRAN;
    UPDATE Orders
       SET Status = 'Cancelled'
     WHERE Status = 'Pending' AND OrderDate < '2025-01-01';   -- never omit WHERE
    IF @@ROWCOUNT > 500 THROW 50001, 'Unexpected row count', 1;   -- guard rail
  COMMIT TRAN;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRAN;
  THROW;                                        -- re-raise the original error
END CATCH;
\`\`\`

- **Atomicity:** all statements in the transaction succeed or none persist.
- Keep transactions **short**. A long-open transaction holds locks and blocks others.
- **\`GO\` is not T-SQL.** It is a batch separator understood by tools such as SSMS and sqlcmd. You cannot use it inside a stored procedure.
- Generic vs T-SQL: \`LIMIT 10\` (generic/MySQL/PostgreSQL) vs \`TOP (10)\`; \`NOW()\` vs \`GETDATE()\`/\`SYSDATETIME()\`; \`IFNULL\` vs \`ISNULL\` or ANSI \`COALESCE\`; \`BEGIN TRANSACTION\` / \`COMMIT\` / \`ROLLBACK\` are the same idea with T-SQL spelling.
`,
    },
    {
      id: 'sql.perf', title: 'Indexes, slow queries, blocking and deadlocks', minutes: 25,
      md: `
**Indexes** speed up reads by seek instead of scan, but cost write time and space. A missing index is one possible cause of slowness. Others: non-sargable predicates (\`WHERE YEAR(OrderDate)=2026\`), stale statistics, parameter sniffing, row multiplication, blocking, an undersized server, or returning too many rows.

**Sargable:** \`WHERE OrderDate >= '2026-01-01' AND OrderDate < '2027-01-01'\` can use an index. A function on the column usually cannot.

**Investigate with evidence:** actual execution plan (scans, key lookups, estimated vs actual rows), \`SET STATISTICS IO, TIME ON\`, **Query Store** (history of query plans and runtimes, to see regressions after a change), wait statistics, and the DMVs \`sys.dm_exec_requests\` / \`sys.dm_tran_locks\`.

**Blocking vs deadlock**

| | Blocking | Deadlock |
|---|---|---|
| Shape | Session B waits for a lock held by A | A waits for B **and** B waits for A (cycle) |
| Resolves itself? | When A commits/rolls back | Never. SQL Server picks a **victim** (error 1205) and rolls it back |
| Evidence | \`blocking_session_id\` in \`sys.dm_exec_requests\`, long-open transaction | Deadlock graph (Extended Events \`xml_deadlock_report\`), error 1205 |
| Fix direction | Shorter transactions, indexes, find the head blocker | Consistent access order, shorter transactions, retry the victim |

Killing a session (\`KILL spid\`) rolls back its work and is a **last resort** with approval.

**Connection failures:** work outward. Host name resolves? Port reachable (default TCP 1433)? SQL Server service running and listening? Firewall/security group? Credentials and login/DB permissions? TLS/certificate settings? Connection vs query timeout (a *login* timeout and a *command* timeout are different problems)?
`,
    },
    {
      id: 'sql.ops', title: 'Operating SQL Server: connections, pools, logs, resources', minutes: 20,
      md: `
Not every database problem is a bad query. Work from the client to the engine and keep evidence at each step.

| Symptom | Likely area | First read-only evidence |
|---|---|---|
| "Timeout expired" while *connecting* | DNS, port 1433, firewall, service down, TLS | \`nslookup\`, \`Test-NetConnection\`/\`nc -vz host 1433\`, SQL error log |
| Login failed, **error 18456** | Credentials, disabled login, default DB missing, auth mode | Error log (the *state* number gives the reason), login properties |
| Cannot connect to a **named instance** | SQL Browser (UDP 1434) blocked or stopped, dynamic port | Connect with \`host,port\` to bypass Browser |
| "Timeout expired" during a **query** | Blocking, slow plan, resource waits | \`sys.dm_exec_requests\`, plan, Query Store |
| "Max pool size was reached" | **Connection leak** or too many concurrent callers | Application pool metrics, \`sys.dm_exec_sessions\` grouped by host/program |
| Many sleeping sessions, rising count | Connections not returned to the pool | Count by \`host_name\`, \`program_name\`, \`login_name\` |
| Writes fail, "transaction log is full" | Open long transaction, no log backup (FULL recovery), disk full | \`sys.databases.log_reuse_wait_desc\`, \`DBCC SQLPERF(LOGSPACE)\`, \`df -h\` |
| Everything slow, tempdb growth | Large sorts/spills, version store, long snapshot transactions | tempdb usage DMVs, top consumers |
| Failover or restart seen | AG/cluster failover, patching, OOM | Error log, Windows/systemd logs, AG dashboard |
| Disk or memory pressure | Data/log volume full, OS memory pressure | \`df -h\`, \`free -m\`, \`sys.dm_os_sys_memory\`, wait stats |

**Connection pooling.** A client-side pool (for example ADO.NET, default max 100 per connection string) reuses open connections. *Pool exhaustion* means every pooled connection is in use and callers wait until the **connection timeout** (default 15 s), then fail with "timeout ... max pool size was reached". Causes: connections not disposed (leak), long-running queries or blocking holding connections, or a traffic spike. **Raising the max pool size usually hides a leak and adds load to the server.** Look at what the connections are doing first.

\`\`\`sql
-- Sessions by application: a leak shows as many idle sessions with open connections from one host/program
SELECT host_name, program_name, COUNT(*) AS Sessions,
       SUM(CASE WHEN status = 'sleeping' THEN 1 ELSE 0 END) AS Sleeping
FROM sys.dm_exec_sessions
WHERE is_user_process = 1
GROUP BY host_name, program_name
ORDER BY Sessions DESC;
\`\`\`

**Error log first.** The SQL Server error log shows login failures (with state), restarts, I/O warnings and deadlock/stack-dump messages. Read it for the incident window before anything else.

**Transaction log full (error 9002).** The log cannot truncate while something needs it: an open transaction, a missing log backup under FULL recovery, replication or AG lag. Check \`log_reuse_wait_desc\`. Do not shrink or delete log files as a first move, and do not switch recovery models without the DBA, because that breaks the backup chain.

**tempdb.** A shared scratch database for sorts, hash joins, temp tables and row versioning. It is recreated at restart. Growth comes from: queries that spill to disk (bad estimates, huge sorts), many or large temp tables, or a **long-running snapshot/read-committed-snapshot transaction** keeping the version store from cleaning up. Evidence: \`sys.dm_db_file_space_usage\` (user objects, internal objects, version store), \`sys.dm_tran_active_snapshot_database_transactions\` for the oldest transaction, and the top sessions by tempdb allocation. A restart frees tempdb but also drops every connection and hides the cause.

**Failover and Availability Groups (AG).** A failover moves the primary role to another replica, so clients see dropped connections and brief errors, then reconnect through the **listener**. Questions to answer: *did it fail over (and when)*, *was it planned or automatic*, *why* (node/OS crash, patching, health check timeout, storage, network partition), and *is it healthy now* (all replicas SYNCHRONIZED, no large send/redo queue). Clients must use the **listener name** (and \`MultiSubnetFailover=True\` on multi-subnet setups) rather than a single node name. Evidence: AG dashboard, \`sys.dm_hadr_availability_replica_states\`, the SQL error log and cluster logs. Do **not** force a manual failover during an incident unless the owner decides it, and never force failover with potential data loss without explicit approval.

**Safe habits:** diagnostics are read-only DMV or log reads. \`KILL\`, restarting the service, changing max memory or recovery model are changes: get approval, know the rollback and the blast radius (every application on the instance).
`,
      deep: 'On Linux, the service is \`mssql-server\` (\`systemctl status mssql-server\`) and logs live under \`/var/opt/mssql/log/errorlog\`. Memory limits can be set with \`mssql-conf\`. The Microsoft Linux troubleshooting guide in the references covers connection and startup checks.',
    },
  ],
  commands: [
    { cmd: "SELECT TOP (5) * FROM Incidents ORDER BY CreatedAt DESC;", lang: 'sql', explain: 'T-SQL TOP. Always pair TOP with ORDER BY.' },
    { cmd: "SELECT CustomerID, COUNT(*) AS Dupes FROM Customers GROUP BY CustomerID HAVING COUNT(*) > 1;", lang: 'sql', explain: 'Find duplicate keys.' },
    { cmd: "SELECT o.OrderID FROM Orders o LEFT JOIN Customers c ON c.CustomerID = o.CustomerID WHERE c.CustomerID IS NULL;", lang: 'sql', explain: 'Orphans: orders pointing at a missing customer.' },
    { cmd: "SELECT blocking_session_id, session_id, wait_type, wait_time FROM sys.dm_exec_requests WHERE blocking_session_id <> 0;", lang: 'sql', explain: 'Who is blocked and by whom (read-only DMV query).' },
    { cmd: "SET STATISTICS IO, TIME ON;", lang: 'sql', explain: 'Print logical reads and CPU/elapsed time for the next statements.' },
    { cmd: "SELECT TOP (20) host_name, program_name, status, login_time FROM sys.dm_exec_sessions WHERE is_user_process = 1 ORDER BY login_time;", lang: 'sql', explain: 'Who is connected and from where. Useful for pool leaks and unexpected clients (read-only).' },
    { cmd: "SELECT SUM(user_object_reserved_page_count)*8/1024 AS UserMB, SUM(internal_object_reserved_page_count)*8/1024 AS InternalMB, SUM(version_store_reserved_page_count)*8/1024 AS VersionStoreMB FROM tempdb.sys.dm_db_file_space_usage;", lang: 'sql', explain: 'What is filling tempdb: user temp tables, internal sorts/spills, or the version store (read-only).' },
    { cmd: "SELECT replica_server_name, role_desc, synchronization_health_desc FROM sys.dm_hadr_availability_replica_states s JOIN sys.availability_replicas r ON r.replica_id = s.replica_id;", lang: 'sql', explain: 'Availability Group health per replica: who is primary and whether replicas are synchronised.' },
    { cmd: "SELECT name, log_reuse_wait_desc FROM sys.databases;", lang: 'sql', explain: 'Why the transaction log cannot truncate (ACTIVE_TRANSACTION, LOG_BACKUP, ...).' },
    { cmd: "sudo tail -n 50 /var/opt/mssql/log/errorlog", lang: 'bash', explain: 'SQL Server on Linux error log: login failures, restarts and I/O warnings (read-only).' },
    { cmd: "sqlcmd -S db.example.internal,1433 -d AppDb -Q \"SELECT 1\" -l 5", lang: 'bash', explain: 'Connectivity test with a 5-second login timeout (credentials come from your environment, not the command).' },
  ],
  checklist: {
    title: 'How to reason about a SQL task',
    steps: [
      'Name the grain: one row per what? Which tables hold it?',
      'Pick join types: which side must keep rows with no match (LEFT)?',
      'Aggregate the many-side before joining to avoid duplicate inflation.',
      'Decide NULL handling (COUNT(col), COALESCE, IS NULL) and the filter location (ON vs WHERE).',
      'Make ordering deterministic with a tiebreaker.',
      'For changes: SELECT first, explicit transaction, row-count check, rollback path.',
    ],
  },
  refs: [
    { label: 'Transact-SQL reference', url: 'https://learn.microsoft.com/en-us/sql/t-sql/language-reference' },
    { label: 'T-SQL SELECT', url: 'https://learn.microsoft.com/en-us/sql/t-sql/queries/select-transact-sql' },
    { label: 'SQL Server troubleshooting on Linux', url: 'https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-troubleshooting-guide' },
    { label: 'SQL Server performance best practices', url: 'https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-performance-best-practices' },
  ],
  challenges: [
    mcq({
      id: 'sql-1', module: M, level: 'foundational', topic: 'NULL and COUNT', title: 'COUNT(*) vs COUNT(column)',
      prompt: `\`Incidents\` has 10 rows. \`ResolvedAt\` is NULL for the 3 incidents still open. What do these return?

\`\`\`sql
SELECT COUNT(*) AS a, COUNT(ResolvedAt) AS b FROM Incidents;
\`\`\``,
      hints: ['Which one skips NULL?'],
      opts: [
        ['a = 10, b = 7', true, '`COUNT(*)` counts rows, `COUNT(col)` counts non-NULL values.'],
        ['a = 10, b = 10', false, 'COUNT(column) ignores NULLs.'],
        ['a = 7, b = 7', false, 'COUNT(*) counts every row, NULLs included.'],
        ['a = 10, b = 3', false, 'That is the number of NULLs, not the number of non-NULLs.'],
      ],
      steps: 'COUNT(*) = all rows = 10. COUNT(ResolvedAt) excludes the 3 NULLs = 7.',
      evidence: '3 of 10 rows have NULL in ResolvedAt.',
      mistakes: 'Assuming COUNT(col) counts rows. Writing `= NULL` instead of `IS NULL` to find the open ones.',
      interview: '"COUNT(*) counts rows, COUNT(column) counts non-NULL values."',
      related: ['sql.schema'],
    }),
    rubric({
      id: 'sql-2', module: M, level: 'foundational', topic: 'JOIN and GROUP BY', title: 'Revenue per region', minutes: 8,
      prompt: `Using the schema below, write T-SQL that returns, per **Region**, the number of **distinct customers who placed at least one Paid order** and the **sum of TotalAmount** of Paid orders. Show the highest revenue first.

\`\`\`
${SCHEMA}
\`\`\``,
      hints: ['INNER JOIN Customers to Orders; filter on Status.', 'COUNT(DISTINCT c.CustomerID).'],
      parts: [{
        id: 'sql', label: 'T-SQL query', input: 'code', lang: 'sql', placeholder: 'SELECT ...',
        criteria: [
          crit('join', 'Joins Customers to Orders on CustomerID', 3, { all: [/join/i, /customerid\s*=\s*\w+\.customerid|\w+\.customerid\s*=\s*\w+\.customerid/i] }, 'Join on `CustomerID` between Customers and Orders.', 'objective'),
          crit('filter', "Filters Status = 'Paid'", 3, { any: [/status\s*=\s*'paid'/i, /status\s+in\s*\(\s*'paid'\s*\)/i] }, "Filter the orders with `Status = 'Paid'`.", 'objective'),
          crit('group', 'Groups by Region', 3, { all: [/group\s+by[\s\S]*region/i] }, 'GROUP BY Region.', 'objective'),
          crit('distinct', 'Counts DISTINCT customers (not order rows)', 3, { any: [/count\s*\(\s*distinct\s+\w*\.?customerid\s*\)/i] }, 'A customer with several orders would be counted several times. Use `COUNT(DISTINCT c.CustomerID)`.', 'objective'),
          crit('sum', 'Sums TotalAmount', 2, { any: [/sum\s*\(\s*\w*\.?totalamount\s*\)/i] }, 'SUM(o.TotalAmount).', 'objective'),
          crit('order', 'Orders by the revenue descending', 2, { any: [/order\s+by[\s\S]*(sum\s*\([^)]*\)|\w+)\s+desc/i] }, 'ORDER BY the total (or its alias) DESC.', 'objective'),
          crit('nogeneric', 'Uses T-SQL, not LIMIT / NOW()', 1, { none: [/\blimit\s+\d+/i, /\bnow\s*\(\s*\)/i] }, 'LIMIT and NOW() are not T-SQL. Use TOP and GETDATE().', 'style'),
        ],
        reference: { lang: 'sql', text: `SELECT c.Region,
       COUNT(DISTINCT c.CustomerID) AS Customers,
       SUM(o.TotalAmount)           AS Revenue
FROM Customers AS c
INNER JOIN Orders AS o ON o.CustomerID = c.CustomerID
WHERE o.Status = 'Paid'
GROUP BY c.Region
ORDER BY Revenue DESC, c.Region;` },
      }],
      steps: 'Inner join (customers without paid orders are not wanted), filter rows with WHERE, group, count distinct customers, sum, order.',
      evidence: 'The prompt asks for "distinct customers" and "Paid orders".',
      mistakes: 'COUNT(*) instead of COUNT(DISTINCT). Filtering Status after aggregation. Missing tiebreaker in ORDER BY.',
      interview: '"Join, filter paid rows, group by region, count distinct customers, sum totals, order by revenue."',
      related: ['sql.schema'],
    }),
    rubric({
      id: 'sql-3', module: M, level: 'practical', topic: 'orphans & duplicates', title: 'Orphaned and duplicate data', minutes: 10,
      prompt: `Write **two** T-SQL queries.

**Q1:** list \`Orders\` whose \`CustomerID\` does not exist in \`Customers\` (orphans).
**Q2:** list customers with the same \`CustomerName\` and \`Region\` appearing more than once (possible duplicates), with the number of rows.`,
      hints: ['LEFT JOIN … WHERE right key IS NULL, or NOT EXISTS.', 'GROUP BY + HAVING COUNT(*) > 1.'],
      parts: [
        {
          id: 'q1', label: 'Q1: orphan orders', input: 'code', lang: 'sql',
          criteria: [
            crit('anti', 'Uses anti-join (LEFT JOIN … IS NULL or NOT EXISTS)', 6, { any: [/left\s+(outer\s+)?join[\s\S]*is\s+null/i, /not\s+exists\s*\(/i, /not\s+in\s*\(\s*select/i] }, 'Use `LEFT JOIN Customers c … WHERE c.CustomerID IS NULL` or `NOT EXISTS`.', 'objective'),
            crit('orders', 'Selects from Orders', 2, { any: [/from\s+orders/i] }, 'The result should come from Orders.', 'objective'),
            crit('trap', 'Does not use `= NULL` or an INNER JOIN', 2, { none: [/=\s*null\b/i, /where[\s\S]*=\s*null/i] }, 'Never compare with `= NULL`; use `IS NULL`.', 'objective'),
          ],
          reference: { lang: 'sql', text: `SELECT o.*\nFROM Orders AS o\nLEFT JOIN Customers AS c ON c.CustomerID = o.CustomerID\nWHERE c.CustomerID IS NULL;` },
        },
        {
          id: 'q2', label: 'Q2: duplicate customers', input: 'code', lang: 'sql',
          criteria: [
            crit('group', 'Groups by name and region', 4, { all: [/group\s+by[\s\S]*customername/i, /group\s+by[\s\S]*region/i] }, 'GROUP BY CustomerName, Region.', 'objective'),
            crit('having', 'HAVING COUNT(*) > 1', 4, { any: [/having\s+count\s*\(\s*(\*|1|\w+)\s*\)\s*(>\s*1|>=\s*2)/i] }, 'Filter groups with `HAVING COUNT(*) > 1`. WHERE cannot filter aggregates.', 'objective'),
            crit('where', 'Does not put the aggregate in WHERE', 2, { none: [/where[^;]*count\s*\(/i] }, 'Aggregates are not allowed in WHERE.', 'objective'),
          ],
          reference: { lang: 'sql', text: `SELECT CustomerName, Region, COUNT(*) AS Copies\nFROM Customers\nGROUP BY CustomerName, Region\nHAVING COUNT(*) > 1\nORDER BY Copies DESC, CustomerName;` },
        },
      ],
      steps: 'Orphans need an anti-join because a plain INNER JOIN would drop them. Duplicates are found by grouping on the natural key and keeping groups with more than one row.',
      evidence: 'The terms "does not exist" and "more than once" map to anti-join and HAVING.',
      mistakes: '`WHERE c.CustomerID = NULL`. NOT IN with a subquery that returns NULLs (returns nothing). WHERE COUNT(*) > 1.',
      interview: '"Anti-join for orphans, GROUP BY HAVING for duplicates."',
      related: ['sql.schema'],
    }),
    mcq({
      id: 'sql-4', module: M, level: 'practical', topic: 'join inflation', title: 'Why is revenue too high?', multi: true,
      prompt: `A report shows revenue far above finance's figure:

\`\`\`sql
SELECT c.Region, SUM(o.TotalAmount) AS Revenue
FROM Customers c
JOIN Orders o       ON o.CustomerID = c.CustomerID
JOIN OrderItems oi  ON oi.OrderID = o.OrderID
GROUP BY c.Region;
\`\`\`

Select **all** correct statements.`,
      hints: ['How many OrderItems rows does one order have?'],
      opts: [
        ['Each order appears once per item after the join, so `o.TotalAmount` is summed multiple times.', true, 'Join fan-out multiplies the one-side values.'],
        ['Summing `oi.Quantity * oi.UnitPrice` instead would avoid the inflation (if item totals are the intended revenue).', true, 'Item-level values match the item-level grain.'],
        ['Aggregating the items per order in a CTE and then joining one row per order fixes the grain.', true, 'The join then keeps one row per order.'],
        ['Adding `DISTINCT` inside `SUM(DISTINCT o.TotalAmount)` is a reliable fix.', false, 'It would drop legitimate orders that share the same total. It hides the problem and gives wrong results.'],
        ['Changing the join to LEFT JOIN removes the duplicates.', false, 'LEFT JOIN keeps unmatched rows. It does not reduce fan-out.'],
      ],
      steps: 'Identify the grain after each join. Orders→OrderItems is one-to-many, so order-level numbers repeat.',
      evidence: 'Revenue is taken from Orders but the query joins down to item level.',
      mistakes: 'Using DISTINCT to "fix" totals. Not checking row counts before and after a join.',
      interview: '"The join is at item grain, so order totals repeat. Aggregate at the right grain first."',
      related: ['sql.schema'],
    }),
    rubric({
      id: 'sql-5', module: M, level: 'practical', topic: 'transactions', title: 'Safe update inside a transaction', minutes: 10,
      prompt: `Support asks you to mark all \`Incidents\` with \`Status = 'Open'\`, \`ServiceName = 'billing-api'\` and \`CreatedAt\` before **2026-01-01** as \`'Closed'\`, and to stamp \`ResolvedAt\` with the current time.

Write the T-SQL as you would run it in production: preview first, explicit transaction, row-count guard (abort if more than 50 rows), error handling and rollback.`,
      hints: ['`BEGIN TRY / BEGIN TRAN`, `@@ROWCOUNT`, `THROW`.', 'The preview is a SELECT with the same WHERE.'],
      parts: [{
        id: 'sql', label: 'T-SQL', input: 'code', lang: 'sql',
        criteria: [
          crit('preview', 'Previews affected rows with a SELECT using the same filter', 2, { all: [/select[\s\S]*from\s+incidents/i] }, 'Run a SELECT with the same WHERE first and check the count.', 'objective'),
          crit('where', 'UPDATE has a precise WHERE (status, service, date)', 4, { all: [/update\s+incidents/i, /status\s*=\s*'open'/i, /servicename\s*=\s*'billing-api'/i, /createdat\s*<\s*'?2026-01-01/i] }, 'The WHERE must include all three conditions.', 'objective'),
          crit('set', 'Sets Status and ResolvedAt = GETDATE()/SYSDATETIME()', 3, { all: [/set[\s\S]*status\s*=\s*'closed'/i, /resolvedat\s*=\s*(getdate|sysdatetime|getutcdate|sysutcdatetime)\s*\(\s*\)/i] }, "Set `Status = 'Closed'` and `ResolvedAt = GETDATE()` (T-SQL).", 'objective'),
          crit('tran', 'Explicit transaction with COMMIT and ROLLBACK', 3, { all: [/begin\s+tran/i, /commit/i, /rollback/i] }, 'Use BEGIN TRAN, COMMIT, and ROLLBACK on failure.', 'objective'),
          crit('guard', 'Row-count guard with @@ROWCOUNT', 2, { any: [/@@rowcount/i, /rowcount_big/i] }, 'Check `@@ROWCOUNT` against 50 and roll back if exceeded.', 'objective'),
          crit('trycatch', 'TRY...CATCH (or equivalent error handling)', 2, { all: [/begin\s+try/i, /begin\s+catch/i] }, 'Wrap in BEGIN TRY / BEGIN CATCH and roll back in CATCH.', 'objective'),
          crit('generic', 'Uses T-SQL, no LIMIT / NOW()', 1, { none: [/\blimit\s+\d+/i, /\bnow\s*\(/i] }, 'LIMIT and NOW() are not T-SQL.', 'style'),
        ],
        reference: { lang: 'sql', text: `-- 1) Preview
SELECT IncidentID, Status, CreatedAt
FROM Incidents
WHERE Status = 'Open' AND ServiceName = 'billing-api' AND CreatedAt < '2026-01-01';

-- 2) Change, guarded
BEGIN TRY
  BEGIN TRAN;
    UPDATE Incidents
       SET Status = 'Closed', ResolvedAt = GETDATE()
     WHERE Status = 'Open' AND ServiceName = 'billing-api' AND CreatedAt < '2026-01-01';

    IF @@ROWCOUNT > 50
      THROW 50001, 'More rows than expected; rolling back.', 1;
  COMMIT TRAN;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRAN;
  THROW;
END CATCH;` },
      }],
      steps: 'Preview with SELECT → BEGIN TRY → BEGIN TRAN → UPDATE with full WHERE → check @@ROWCOUNT → COMMIT; CATCH rolls back and re-raises.',
      evidence: 'The three conditions in the request and the "abort if > 50 rows" requirement.',
      mistakes: 'UPDATE without WHERE. Checking @@ROWCOUNT after another statement reset it. Leaving the transaction open after an error. Using NOW().',
      interview: '"Preview, transaction, a guard on the row count, rollback on any error, then verify."',
      related: ['sql.data'],
    }),
    mcq({
      id: 'sql-6', module: M, level: 'practical', topic: 'T-SQL specifics', title: 'Which statements are valid T-SQL?', multi: true,
      prompt: `Select **all** statements that are correct about SQL Server / T-SQL.`,
      opts: [
        ['`SELECT TOP (5) * FROM Incidents ORDER BY CreatedAt DESC;` returns the five newest rows.', true, 'T-SQL uses TOP, with ORDER BY to make "newest" meaningful.'],
        ['`GO` is a batch separator recognised by client tools such as SSMS and sqlcmd, not a T-SQL statement.', true, 'The server never receives GO.'],
        ['`SELECT * FROM Incidents LIMIT 5;` works in SQL Server.', false, 'LIMIT is MySQL/PostgreSQL. SQL Server uses TOP or OFFSET…FETCH.'],
        ['`ISNULL(ResolvedAt, GETDATE())` and `COALESCE(ResolvedAt, GETDATE())` both substitute a value for NULL.', true, 'ISNULL is T-SQL specific (two arguments); COALESCE is ANSI and accepts many.'],
        ['`NOW()` returns the current time in SQL Server.', false, 'Use GETDATE(), SYSDATETIME() or CURRENT_TIMESTAMP.'],
      ],
      steps: 'Know the dialect differences that interviewers probe: TOP vs LIMIT, GETDATE vs NOW, ISNULL vs COALESCE, GO, TRY...CATCH.',
      evidence: 'Each option names a dialect-specific feature.',
      mistakes: 'Assuming MySQL syntax. Putting GO in a stored procedure.',
      interview: '"T-SQL has TOP, GETDATE, ISNULL, TRY…CATCH. GO is a client batch separator."',
      related: ['sql.data'],
    }),
    mcq({
      id: 'sql-7', module: M, level: 'advanced', topic: 'blocking vs deadlock', title: 'Blocking or deadlock?',
      prompt: `Two reports arrive.

**Report 1:** \`sys.dm_exec_requests\` shows session 58 with \`blocking_session_id = 52\`, \`wait_type = LCK_M_X\`, wait time growing for 14 minutes. Session 52 is \`sleeping\` with an **open transaction**.

**Report 2:** An application log shows \`Transaction (Process ID 61) was deadlocked on lock resources with another process and has been chosen as the deadlock victim. Error 1205.\`

Which is the best summary?`,
      hints: ['Does the wait ever resolve by itself?'],
      opts: [
        ['Report 1 is blocking from an idle session with an open transaction; Report 2 is a deadlock, with SQL Server rolling back the victim automatically.', true, 'Blocking is a one-way wait; deadlock is a cycle that the engine breaks.'],
        ['Both are deadlocks because there are locks involved.', false, 'Report 1 has a single waiter chain without a cycle.'],
        ['Report 1 is a deadlock; Report 2 is blocking.', false, 'Reversed. Error 1205 is the deadlock victim error.'],
        ['Both are blocking and will clear on their own.', false, 'Report 1 will not clear until session 52 ends its transaction. A deadlock never clears without a victim.'],
      ],
      steps: 'Head blocker = 52 (sleeping with an open transaction). Investigate what it ran last and why it did not commit. Mitigation: ask the application owner to commit/rollback; KILL only with approval. For the deadlock: capture the graph and fix access order.',
      evidence: '`blocking_session_id = 52`, sleeping with open transaction, versus error 1205.',
      mistakes: 'Killing sessions first. Calling every lock wait a deadlock.',
      interview: '"Blocking is a queue behind a head blocker; a deadlock is a cycle and the engine kills a victim."',
      related: ['sql.perf'],
    }),
    mcq({
      id: 'sql-8', module: M, level: 'advanced', topic: 'connection failure', title: 'Application cannot connect to SQL Server', multi: true,
      prompt: `An app reports "A network-related or instance-specific error occurred while establishing a connection to SQL Server. (Timeout expired)". It worked yesterday. Select **all** reasonable first checks.`,
      opts: [
        ['Resolve the server name and test TCP reachability to the port (default 1433) from the app host.', true, 'Separates DNS and network from SQL Server itself.'],
        ['Check that the SQL Server service is running and listening on the expected port, and review its error log.', true, 'A stopped or restarting service or a changed port explains it.'],
        ['Check recent changes to firewall/security group rules, certificates (TLS) and credentials/login state.', true, 'Frequent causes of "worked yesterday".'],
        ['Rebuild all indexes on the database.', false, 'Index work is unrelated to establishing a connection.'],
        ['Increase the command timeout to 10 minutes.', false, 'This is a connection failure. The command timeout applies after connecting.'],
      ],
      steps: 'Work outward: name → port → service → auth/TLS → recent changes. A login timeout and a query timeout differ.',
      evidence: 'The message is about *establishing* a connection.',
      mistakes: 'Tuning queries for a connection failure. Restarting SQL Server first.',
      interview: '"I check DNS, port reachability, service health, TLS and credentials, then recent changes."',
      related: ['sql.perf'],
    }),
    rubric({
      id: 'sql-9', module: M, level: 'advanced', topic: 'slow query', title: 'Diagnose a slow query from evidence', minutes: 8,
      prompt: `An order-listing query went from 200 ms to 25 s after last night's release.

Evidence:
- Actual plan shows a **Clustered Index Scan** on Orders (estimated rows 1,200, actual rows 4,800,000) and a Key Lookup.
- \`WHERE YEAR(OrderDate) = 2026\` appears in the new code.
- Query Store shows the plan changed yesterday. CPU is normal.

In 4 to 8 sentences give: likely cause(s) *with the evidence*, next evidence to collect, a safe fix, and how you will verify it.`,
      hints: ['What does a function on a column do to index seeks?', 'Estimated vs actual rows suggests what?'],
      parts: [{
        id: 'a', label: 'Analysis', input: 'text', minWords: 50,
        criteria: [
          crit('sarg', 'Identifies non-sargable predicate (function on column) as likely cause', 3, { any: [/sargab/i, /function (on|around|applied)/i, /year\s*\(/i, /prevents? (an )?index seek/i, /can.?t use (the )?index/i, /scan/i] }, 'Identify YEAR(OrderDate) as likely non-sargable, forcing a scan.', 'objective'),
          crit('stats', 'Notes estimate vs actual mismatch (statistics / parameter sniffing) as additional hypothesis', 2, { any: [/statistic/i, /estimat/i, /sniff/i, /cardinality/i] }, 'Mention the estimate vs actual gap: stale statistics or parameter sniffing.'),
          crit('evidence', 'Plans next evidence (actual plan, Query Store, STATISTICS IO, compare old plan)', 2, { any: [/query store/i, /statistics io/i, /execution plan/i, /compare/i, /logical reads/i, /previous plan/i] }, 'Name evidence like Query Store plan comparison or STATISTICS IO.'),
          crit('fix', 'Safe fix: rewrite as a date range, test in non-production, consider index only if justified', 3, { any: [/>=\s*'?2026/i, /date range/i, /between/i, /rewrite/i, /range predicate/i] }, "Rewrite as `OrderDate >= '2026-01-01' AND OrderDate < '2027-01-01'`.", 'objective'),
          crit('caution', 'Avoids "just add an index" / avoids unsupported certainty', 2, { any: [/not (just|always)/i, /trade.?off/i, /write (cost|overhead)/i, /test/i, /likely|probably|suggests/i, /confirm/i] }, 'Add caution: indexes cost writes, and the cause needs confirming.'),
          crit('verify', 'Verification (duration, reads, plan, Query Store after fix)', 2, { any: [/verif/i, /after (the )?(fix|change)/i, /re-?run/i, /compare/i, /duration/i, /baseline/i] }, 'State how you will confirm: duration and logical reads back to baseline.'),
        ],
        reference: { text: 'Most likely cause: the new predicate WHERE YEAR(OrderDate) = 2026 wraps the column in a function, so the optimizer cannot seek on an OrderDate index and scans 4.8 M rows. The Query Store plan change is consistent with the release, and the estimate 1,200 vs actual 4,800,000 suggests stale statistics or a poor estimate that I should confirm, not assume. Next evidence: compare the old and new plans in Query Store, run SET STATISTICS IO, TIME ON in a test environment and check logical reads. Safe fix: rewrite the filter as OrderDate >= \'2026-01-01\' AND OrderDate < \'2027-01-01\', test it, and only then consider an index on OrderDate if the plan still needs one, since an index has write and storage cost. Verify by comparing duration and logical reads to the 200 ms baseline and watching Query Store after deployment.' },
      }],
      steps: 'Evidence → hypothesis: function on column → scan. Estimate gap → statistics. Confirm via plan comparison. Fix the predicate. Index only if still needed. Verify against baseline.',
      evidence: '`YEAR(OrderDate)`, Clustered Index Scan, 1,200 vs 4,800,000 rows, plan change in Query Store.',
      mistakes: '"Add an index" without checking sargability. Blaming hardware when CPU is normal.',
      interview: '"The function on the column blocks a seek. I would confirm with the plan comparison, rewrite as a range, and verify reads and duration."',
      related: ['sql.perf'],
    }),
    order({
      id: 'sql-10', module: M, level: 'advanced', topic: 'blocking investigation', title: 'Order a blocking investigation',
      prompt: `Users report the order screen hangs. You suspect blocking in SQL Server. Order the steps.`,
      items: [
        ['Confirm symptoms and scope: which application, which queries, since when', 'Defines what you are looking for.'],
        ['Query `sys.dm_exec_requests` for sessions with `blocking_session_id <> 0` and find the head blocker', 'Read-only evidence that finds the root of the chain.'],
        ['Inspect what the head blocker is doing: last statement, open transaction, duration, host/application', 'Tells you why the lock is held.'],
        ['Contact the application/job owner and agree on commit, rollback or stop', 'The owner knows whether killing is safe.'],
        ['As a last resort and with approval, `KILL` the head blocker and note the rollback impact', 'A kill rolls back work and can take time. It is a last resort.'],
        ['Verify blocked sessions cleared and record cause and prevention (shorter transactions, indexes)', 'Closes the loop and prevents recurrence.'],
      ],
      steps: 'Scope → read-only DMVs → head blocker → owner → approved action → verify and follow-up.',
      evidence: 'A blocker with an open transaction is the key evidence.',
      mistakes: 'Killing the victims rather than the head blocker. Killing without approval.',
      interview: '"Find the head blocker with the DMVs, find out why, coordinate, then act with approval and verify."',
      related: ['sql.perf'],
    }),
    mcq({
      id: 'sql-11', module: M, level: 'practical', topic: 'connection pool', title: 'Max pool size was reached',
      prompt: `An API logs \`Timeout expired. The timeout period elapsed prior to obtaining a connection from the pool. This may have occurred because all pooled connections were in use and max pool size was reached.\` Evidence:

- \`sys.dm_exec_sessions\` shows 100 sessions from host \`api-7\`, 91 of them \`sleeping\`, with login times spread over the last 3 hours.
- No blocking chains in \`sys.dm_exec_requests\`. Server CPU is 12%.
- The release 3 hours ago added a new report endpoint.

Select the best next step.`,
      hints: ['Sleeping sessions with no blocking and low CPU: who is holding the connections?'],
      opts: [
        ['Suspect a connection leak in the new code (connections opened but not disposed). Compare with the release, check the app pool metrics, and fix or roll back the leak. Raising the pool size is at most a temporary measure.', true, 'Many idle sessions from one host that accumulate over time, with low CPU and no blocking, points to connections not being returned to the pool. It is a hypothesis to confirm in code and metrics.'],
        ['Increase the SQL Server CPU count.', false, 'CPU is 12%. The server is not the bottleneck.'],
        ['Restart SQL Server to clear the sessions.', false, 'Large blast radius, destroys evidence, and the leak returns.'],
        ['Increase Max Pool Size to 1000 and close the incident.', false, 'It delays the failure and adds load to the server. The sleeping sessions show connections are not being used.'],
      ],
      steps: 'Pool exhaustion has two main causes: connections held too long (blocking or slow queries) or never returned (leak). No blocking and mostly sleeping sessions favours a leak. Evidence next: code for the new endpoint (missing using/dispose), pool counters, session growth over time.',
      evidence: '91 of 100 sessions sleeping, spread over 3 hours, one host, CPU 12%, no blocking, release 3 hours ago.',
      mistakes: 'Raising the pool size and moving on. Restarting the database. Blaming server capacity with 12% CPU.',
      interview: '"Mostly idle sessions from one host and a recent release means a likely connection leak. I confirm in the code and pool metrics before touching the database."',
      related: ['sql.ops'],
    }),
    mcq({
      id: 'sql-12', module: M, level: 'practical', topic: 'login failures and instances', title: 'Login failed or cannot find the instance', multi: true,
      prompt: `Select **all** correct statements about SQL Server connection and login troubleshooting.`,
      opts: [
        ['Error 18456 is a login failure, and the **state** number in the server error log tells the real reason (for example wrong password vs disabled login vs missing default database). The client message is deliberately vague.', true, 'The client gets a generic message for security. The server log has the detail.'],
        ['If a named instance cannot be reached, a blocked or stopped SQL Browser service (UDP 1434) can be the cause, and connecting with `host,port` tests that.', true, 'Browser resolves the dynamic port of named instances.'],
        ['A "Timeout expired" while establishing a connection and error 18456 are the same problem.', false, 'A connect timeout is network or service level. 18456 means the server was reached and rejected the login.'],
        ['Checking the SQL Server error log should wait until after restarting the service.', false, 'A restart can change what is logged and loses context. Read the log first.'],
        ['Because credentials are involved, put the password in the diagnostic command line so it is logged for review.', false, 'Never put secrets in command lines or logs. Use environment variables or an interactive prompt.'],
      ],
      steps: 'Distinguish "could not reach" (network, service, Browser) from "reached and refused" (18456) and read the server-side log.',
      evidence: 'Error numbers and wording.',
      mistakes: 'Treating all connection errors the same. Restarting first.',
      interview: '"Connect timeout is path or service. 18456 means the server answered and said no, and the state number in the log says why."',
      related: ['sql.ops'],
    }),
    rubric({
      id: 'sql-13', module: M, level: 'advanced', topic: 'transaction log and resources', title: 'Transaction log is full', minutes: 8,
      prompt: `Writes to \`AppDb\` fail with error 9002 (the transaction log is full). Data volume has space but the log volume is 97% used.

In 4 to 8 sentences: what you check first (read-only), the likely causes, a **safe** mitigation, and what you would **not** do.`,
      hints: ['What stops the log from truncating?', 'Think about long transactions and backups.'],
      parts: [{
        id: 'a', label: 'Analysis', input: 'text', minWords: 45, maxWords: 300,
        criteria: [
          crit('reuse', 'Checks why the log cannot truncate (log_reuse_wait_desc)', 3, { any: [/log_reuse_wait/i, /DBCC\s+SQLPERF/i, /why (the )?log (can.?t|cannot)/i, /ACTIVE_TRANSACTION|LOG_BACKUP/i] }, 'Query `sys.databases.log_reuse_wait_desc` to see what blocks truncation.', 'objective'),
          crit('causes', 'Names likely causes: long open transaction, missing log backup (FULL recovery), replication/AG lag', 3, { any: [/open transaction/i, /long.?running transaction/i, /log backup/i, /full recovery/i, /availability group|replica|replication/i], atLeast: 1 }, 'Name causes like a long open transaction or missing log backups under FULL recovery.', 'objective'),
          crit('mitig', 'Safe mitigation: run/restore the log backup, add log disk space, or end the runaway transaction with owner approval', 3, { any: [/log backup/i, /(add|extend|grow|increase)[^.]*(disk|volume|space|log file)/i, /owner|approval|dba/i, /commit|roll ?back/i] }, 'Take a log backup, add space, or resolve the open transaction with the owner.', 'objective'),
          crit('dont', 'Does not shrink/delete the log or switch recovery model blindly', 3, { any: [/not (shrink|delete|truncate|switch|change)/i, /avoid/i, /would not/i, /don.?t/i, /never/i, /backup chain/i] }, 'Say you will not delete the log file, shrink blindly, or switch recovery models (it breaks the backup chain) without the DBA.', 'safety'),
          crit('verify', 'Verification: writes succeed, log space and reuse wait normal', 2, { any: [/verif/i, /writes? (succeed|work)/i, /log (space|usage)/i, /monitor/i, /confirm/i] }, 'Confirm writes succeed and log space returns to normal.'),
        ],
        reference: { text: 'First I check read-only why the log cannot truncate: SELECT name, log_reuse_wait_desc FROM sys.databases, DBCC SQLPERF(LOGSPACE), and the disk usage of the log volume, plus the error log. Likely causes are a long open transaction (ACTIVE_TRANSACTION), a missing log backup under FULL recovery (LOG_BACKUP), or AG or replication lag. A safe mitigation is to take or run the scheduled log backup, add space to the log volume, or ask the owner to commit or roll back the runaway transaction, with approval. I would not delete or shrink the log file or switch the recovery model blindly, because that can lose data or break the backup chain, and I would involve the DBA. I verify that writes succeed again, log space drops and log_reuse_wait_desc returns to normal.' },
      }],
      steps: 'Evidence: log_reuse_wait_desc and log volume. Causes: open transaction, no log backup, replication lag. Mitigation: log backup or more space or resolve the transaction. Avoid destructive shortcuts.',
      evidence: 'Error 9002 with the log volume at 97% while the data volume is fine.',
      mistakes: 'Deleting the .ldf file. Switching to SIMPLE recovery as a quick fix. Restarting the service.',
      interview: '"I find out what blocks log truncation, take a log backup or add space, and I never delete or shrink the log blindly."',
      related: ['sql.ops'],
    }),
    rubric({
      id: 'sql-14', module: M, level: 'foundational', topic: 'INSERT, subquery and CTE', title: 'INSERT and a subquery', minutes: 8,
      prompt: `Using the schema:

**Q1.** Insert a new incident for service \`'search-api'\`, severity \`'SEV2'\`, status \`'Open'\`, created now (T-SQL). \`IncidentID\` is generated automatically.

**Q2.** Using a **subquery** (or CTE), list customers whose total of Paid orders is greater than the average Paid order total across all Paid orders (show \`CustomerID\` and their total).`,
      parts: [
        {
          id: 'q1', label: 'Q1: INSERT', input: 'code', lang: 'sql',
          criteria: [
            crit('insert', 'INSERT INTO Incidents with a column list', 4, { all: [/insert\s+into\s+incidents\s*\([^)]*servicename[^)]*\)/i, /values\s*\(/i] }, 'Use `INSERT INTO Incidents (ServiceName, Severity, Status, CreatedAt) VALUES (...)`. Always list columns.', 'objective'),
            crit('vals', "Values 'search-api', 'SEV2', 'Open'", 3, { all: [/'search-api'/i, /'SEV2'/i, /'Open'/i] }, 'Supply the three given values.', 'objective'),
            crit('now', 'Uses GETDATE()/SYSDATETIME() (T-SQL)', 3, { any: [/getdate\s*\(\s*\)|sysdatetime\s*\(\s*\)|getutcdate\s*\(\s*\)|sysutcdatetime\s*\(\s*\)|current_timestamp/i], none: [/\bnow\s*\(/i] }, 'Use `GETDATE()` rather than NOW().', 'objective'),
          ],
          reference: { lang: 'sql', text: "INSERT INTO Incidents (ServiceName, Severity, Status, CreatedAt)\nVALUES ('search-api', 'SEV2', 'Open', GETDATE());" },
        },
        {
          id: 'q2', label: 'Q2: subquery', input: 'code', lang: 'sql',
          criteria: [
            crit('paid', "Filters Status = 'Paid'", 3, { any: [/status\s*=\s*'paid'/i] }, "Filter with `Status = 'Paid'`.", 'objective'),
            crit('group', 'Groups by CustomerID and sums TotalAmount', 3, { all: [/group\s+by[\s\S]*customerid/i, /sum\s*\(/i] }, 'GROUP BY CustomerID with SUM(TotalAmount).', 'objective'),
            crit('having', 'Compares with the average in HAVING using a subquery or CTE', 4, { any: [/having[\s\S]*(>|>=)\s*\(\s*select\s+avg/i, /having[\s\S]*avg\s*\(/i, /with\s+\w+\s+as[\s\S]*avg\s*\(/i, /where[\s\S]*>\s*\(\s*select\s+avg/i] }, 'Compare to `(SELECT AVG(TotalAmount) FROM Orders WHERE Status = \'Paid\')` in HAVING, or use a CTE.', 'objective'),
          ],
          reference: { lang: 'sql', text: "SELECT CustomerID, SUM(TotalAmount) AS PaidTotal\nFROM Orders\nWHERE Status = 'Paid'\nGROUP BY CustomerID\nHAVING SUM(TotalAmount) > (SELECT AVG(TotalAmount) FROM Orders WHERE Status = 'Paid')\nORDER BY PaidTotal DESC, CustomerID;" },
        },
      ],
      steps: 'INSERT with an explicit column list and GETDATE(). For Q2 aggregate per customer, then compare each total with a scalar subquery in HAVING.',
      evidence: 'The identity column is omitted, and Paid-only filtering applies to both the totals and the average.',
      mistakes: 'INSERT without a column list. NOW(). Comparing against the average of all statuses.',
      interview: '"Explicit column list on INSERT. A scalar subquery in HAVING compares each group with the overall average."',
      related: ['sql.data', 'sql.schema'],
    }),
    mcq({
      id: 'sql-15', module: M, level: 'advanced', topic: 'tempdb', title: 'tempdb is growing and the disk is almost full',
      prompt: `The tempdb volume is 94% full and growing. Evidence:

\`\`\`
sys.dm_db_file_space_usage (MB):  UserObjects 800   InternalObjects 1,900   VersionStore 21,400
sys.dm_tran_active_snapshot_database_transactions: oldest transaction open for 7 hours (session 91, host reports-01, sleeping)
\`\`\`
Select the best interpretation and next step.`,
      opts: [
        ['The version store dominates tempdb. A transaction open for 7 hours (session 91) prevents version cleanup. Find out why it is open with its owner before any KILL, and plan to fix the long transaction.', true, 'Version store is 21 GB of the total, and an old snapshot transaction keeps row versions alive. The idle session is the lead, to be confirmed with its owner.'],
        ['User temp tables cause it. Drop all #temp tables.', false, 'User objects are only 800 MB. Dropping other sessions\' temp tables is not possible or sensible.'],
        ['Restart SQL Server now to clear tempdb.', false, 'Large blast radius, drops every connection, and the cause returns when the transaction restarts.'],
        ['Shrink tempdb files repeatedly.', false, 'The space is in use by the version store and shrinking will not release it. It causes extra I/O.'],
      ],
      steps: 'Break down tempdb use first (user, internal, version store). A large version store means an old transaction. Identify session 91, last statement and host, talk to the owner, then commit/rollback or KILL only with approval. Prevent: short transactions, alerts on the oldest transaction age.',
      evidence: 'VersionStore 21,400 MB and the 7-hour snapshot transaction from a sleeping session.',
      mistakes: 'Restarting the instance. Shrinking files. Blaming temp tables without looking at the breakdown.',
      interview: '"The version store is the bulk of tempdb, held by a seven-hour transaction on an idle session. I confirm with the owner, then resolve that transaction, not the whole instance."',
      related: ['sql.ops'],
    }),
    mcq({
      id: 'sql-16', module: M, level: 'advanced', topic: 'failover and Availability Groups', title: 'Application errors after an AG failover', multi: true,
      prompt: `At 02:14 the application logged a burst of connection errors for about 40 seconds, then recovered by itself. The DBA says an Availability Group failover happened. The app connection string uses the **node name** \`sql-a.corp\` (the former primary). It now errors intermittently. Select **all** correct statements.`,
      opts: [
        ['The burst fits a failover: connections to the old primary dropped, and the new primary needed time to come online.', true, 'Brief connection errors during failover are expected.'],
        ['Applications should connect through the AG **listener** name (with MultiSubnetFailover where applicable), so they follow the primary role.', true, 'A node name is bound to a specific server, and not to the primary role.'],
        ['Before declaring it resolved, check replica synchronisation health and why the failover happened (health check, patching, node or network problem).', true, 'Recovery is not the same as understanding the cause or checking redundancy.'],
        ['Force a manual failover back now to restore the original layout.', false, 'An unnecessary change during an incident, with risk. It needs the owner and a reason.'],
        ['Increase the command timeout, because this is a query timeout.', false, 'These are connection errors from a role change, not slow queries.'],
      ],
      steps: 'Timeline of the failover (AG dashboard, error log), client connection target (listener vs node), replica health (SYNCHRONIZED, queues), cause of the failover, then app-side retry logic and connection string.',
      evidence: 'A 40-second burst, an AG failover, and a node name in the connection string.',
      mistakes: 'Hard-coding node names. Forcing failover to "fix" layout. Skipping the cause analysis.',
      interview: '"Brief errors are expected during failover. The app should use the listener, and I verify replica health and find out why it failed over."',
      related: ['sql.ops'],
    }),
  ],
};
