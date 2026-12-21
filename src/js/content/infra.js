import { mcq, order, rubric, crit } from './helpers.js';

const M = 'infra';

export default {
  id: M, day: 1, title: 'Infrastructure fundamentals', minutes: 60, difficulty: 'Foundational to practical', short: 'CPU, memory, disk, network, DNS, HTTP, monitoring',
  objectives: [
    'Tell CPU saturation from I/O wait, and load average from CPU usage.',
    'Separate disk space exhaustion from inode exhaustion and recognise memory pressure and OOM kills.',
    'Locate a failure on the path DNS, TCP, TLS, HTTP and the application from one command output.',
    'Choose metrics, logs or traces for the question at hand and state blast radius before acting.',
  ],
  lessons: [
    {
      id: 'infra.resources', title: 'Resource saturation: CPU, memory, disk, I/O', minutes: 12,
      md: `
**Load average is not CPU usage.** On Linux it counts runnable tasks *and* tasks in uninterruptible sleep (usually waiting for disk). Compare it with the core count (\`nproc\`). A load of 12 on 4 cores with 70% CPU idle and high \`%wa\` is an I/O problem, not a CPU problem.

| Symptom | Likely meaning | Next evidence |
|---|---|---|
| High \`%us\`/\`%sy\`, load ≈ cores or more | CPU saturation | \`top\`/\`ps --sort=-%cpu\`, per-process CPU |
| Low CPU, high \`%wa\`, load high | Disk or network-FS wait | \`iostat -x 1\`, \`iotop\`, \`dmesg\` |
| \`free\` available is small, swap in use and growing | Memory pressure | \`ps --sort=-rss\`, \`vmstat 1\` (si/so) |
| Process vanished, "Killed" in logs | OOM killer | \`dmesg -T \\| grep -i oom\`, \`journalctl -k\` |
| "No space left on device" but \`df -h\` shows free space | Inode exhaustion | \`df -i\`, find directories with many small files |

**Memory:** read the *available* column of \`free\`, not *free*. Linux uses spare memory as page cache, which is reclaimable. Pressure shows up as swapping (\`si\`/\`so\` in \`vmstat\`), growing major faults and OOM kills.

**Disk:** capacity (\`df -h\`) and inodes (\`df -i\`) are separate limits. A deleted file that a process still holds open keeps using space until the process closes it (\`lsof +L1\`).
`,
      deep: `Pressure Stall Information (\`/proc/pressure/cpu|memory|io\`) gives a direct measure of time tasks spent stalled. It is a better saturation signal than load average when available. Containers add cgroup limits: a container can be OOM killed while the host has plenty of free memory.`,
    },
    {
      id: 'infra.network', title: 'The network path: DNS, TCP, TLS, HTTP', minutes: 12,
      md: `
Walk the path in order. Each layer fails differently, and the error tells you which layer.

| Layer | Failure looks like | Meaning |
|---|---|---|
| DNS | \`curl: (6) Could not resolve host\`, \`NXDOMAIN\`, \`SERVFAIL\` | Name did not resolve. Nothing about the server is proven. |
| TCP refused | \`curl: (7) Failed to connect ... Connection refused\` | Host reachable, nothing listening on that port (or active reject). Fast failure. |
| TCP timeout | \`curl: (28) Connection timed out\` | Packets dropped: firewall, security group, route, or host down. Slow failure. |
| TLS | \`curl: (35)\`, \`(60) certificate problem\` | TCP worked. Certificate expired, name mismatch, untrusted CA or protocol mismatch. |
| Connection reset | \`Connection reset by peer\` | Peer or middlebox closed the connection abruptly (crash, proxy limit, idle timeout). |
| HTTP | Status code returned | The application path is reachable. Read the code family. |

**HTTP families:** 2xx success, 3xx redirect, 4xx client error (also bad auth, rate limit), 5xx server error. For proxies: **502** bad gateway (upstream sent an invalid response or closed), **503** unavailable (no healthy upstream, overloaded, maintenance), **504** gateway timeout (upstream too slow).

\`curl -v\` shows each phase. \`curl -w '%{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total}\\n'\` shows where time is spent.
`,
    },
    {
      id: 'infra.observability', title: 'Monitoring, cloud primitives and blast radius', minutes: 10,
      md: `
**Metrics** answer "how much / how often / since when" (rates, errors, saturation, latency). **Logs** answer "what happened in this event". **Traces** answer "where in the request path did the time or error occur".

An alert is a **symptom** ("p99 latency high"). Root-cause evidence is what you gather *after* it: a deploy, a saturated dependency, a full disk. Never report the alert as the cause.

**Cloud primitives to recognise:** VM (compute), block storage (disk attached to one VM), object storage (HTTP API, no POSIX semantics), managed database (you do not own the OS), VPC / subnet / route table / firewall or security group (who can reach whom).

**Dependency mapping and blast radius:** before changing anything, list what depends on the component (upstream callers) and what it depends on (downstream). Restarting a shared database, DNS server or node affects everything behind it. Prefer the smallest reversible action.
`,
    },
  ],
  commands: [
    { cmd: 'top -b -n1 | head -15', lang: 'bash', explain: 'One snapshot of load, CPU split (us/sy/wa/id), memory and the busiest processes.' },
    { cmd: 'free -m', lang: 'bash', explain: 'Memory in MiB. Read the "available" column and swap used.' },
    { cmd: 'df -h && df -i', lang: 'bash', explain: 'Capacity and inode usage per filesystem. Check both.' },
    { cmd: 'ps -eo pid,ppid,stat,%cpu,%mem,rss,cmd --sort=-rss | head', lang: 'bash', explain: 'Top memory consumers. STAT "D" means uninterruptible sleep, "Z" zombie.' },
    { cmd: 'systemctl status nginx --no-pager', lang: 'bash', explain: 'Unit state, recent restarts and last log lines. Read-only.' },
    { cmd: 'ss -ltnp', lang: 'bash', explain: 'Listening TCP sockets with owning process. Confirms a service is bound to the expected address and port.' },
    { cmd: 'curl -sv -o /dev/null --max-time 5 https://example.com/health', lang: 'bash', explain: 'Verbose request that shows DNS, connect, TLS and HTTP phases with a bounded timeout.' },
    { cmd: 'dig +short example.com A', lang: 'bash', explain: 'Resolve a name. Add @8.8.8.8 style server only to compare resolvers, not as a fix.' },
  ],
  checklist: {
    title: 'How to reason about an unhealthy host or service',
    steps: [
      'State the symptom, who is affected and since when.',
      'Check the saturation basics: CPU/load, memory/swap, disk and inodes, I/O wait.',
      'Check the process: is it running, restarting, bound to the right port?',
      'Walk the path: DNS, TCP, TLS, HTTP, from the client side, then from the server side.',
      'Compare with a recent change (deploy, config, certificate, quota, scaling event).',
      'Pick the lowest-risk next evidence. Mutate only after you can say what you expect to change.',
    ],
  },
  refs: [
    { label: 'Linux man-pages project', url: 'https://www.man7.org/linux/man-pages/' },
    { label: 'GNU Coreutils Manual', url: 'https://www.gnu.org/software/coreutils/manual/coreutils.html' },
    { label: 'OpenTelemetry concepts', url: 'https://opentelemetry.io/docs/concepts/' },
  ],
  challenges: [
    mcq({
      id: 'infra-1', module: M, level: 'foundational', topic: 'CPU vs I/O', title: 'Load average of 12 on 4 cores',
      prompt: `A 4-core VM is slow. \`top\` shows:

\`\`\`
top - 10:41:07 up 22 days,  load average: 12.31, 11.80, 9.42
%Cpu(s):  4.1 us,  2.0 sy,  0.0 ni, 21.5 id, 71.9 wa,  0.0 hi,  0.5 si
MiB Mem :  7821.0 total,  1204.3 free,  2310.6 used,  4306.1 buff/cache
\`\`\`

What is the best interpretation and next step?`,
      hints: ['Compare the idle and wa figures with the load average.', 'Load includes tasks blocked on disk.'],
      opts: [
        ['CPU saturation. Add vCPUs or kill the busiest process.', false, 'User plus system CPU is only about 6%. CPUs are mostly waiting, not computing.'],
        ['Tasks are blocked on I/O (72% wa). Check disk latency and which processes are in D state, for example with `iostat -x 1` and `ps`.', true, 'High load with low us/sy and very high wa points to storage or network-filesystem wait. `iostat -x` and D-state processes are the next evidence.'],
        ['Memory pressure. Add RAM immediately.', false, 'Free plus cache is healthy and swap is not mentioned. This does not show memory pressure.'],
        ['A kernel bug. Reboot the VM.', false, 'Rebooting destroys evidence and is unsupported by the data. Collect I/O evidence first.'],
      ],
      steps: '1. Read the CPU split: us+sy ≈ 6%, idle 21%, wa 72%.\n2. Load average counts tasks in uninterruptible sleep, so a high load with idle-ish CPUs means blocked tasks.\n3. Next evidence: `iostat -x 1` (await, %util), `ps -eo stat,cmd | grep "^D"`, `dmesg -T` for storage errors.',
      evidence: 'The line `71.9 wa` and `4.1 us, 2.0 sy` together with load 12 on 4 cores.',
      mistakes: 'Reading load average as CPU usage. Adding CPUs to an I/O-bound host. Rebooting before collecting evidence.',
      interview: '"Load is high but the CPUs are waiting, not busy. That is I/O wait, so I check disk latency and which processes are in D state before changing anything."',
      related: ['infra.resources'],
    }),
    mcq({
      id: 'infra-2', module: M, level: 'foundational', topic: 'Disk vs inode', title: '"No space left on device" with free space',
      prompt: `An application fails with \`No space left on device\` while writing small files to \`/var/spool/app\`.

\`\`\`
$ df -h /var
Filesystem      Size  Used Avail Use% Mounted on
/dev/sdb1        50G   19G   29G  40% /var
$ df -i /var
Filesystem      Inodes   IUsed IFree IUse% Mounted on
/dev/sdb1      3276800 3276800     0  100% /var
\`\`\`

What is the cause and the safest next step?`,
      hints: ['Two different limits exist per filesystem.', 'What does IFree = 0 mean?'],
      opts: [
        ['Block capacity is exhausted. Extend the volume.', false, 'Only 40% of blocks are used. Extending would not add inodes on most filesystems.'],
        ['Inodes are exhausted by a very large number of small files. Find which directory holds them (read-only), then clean up with an agreed rule.', true, 'IUse% is 100% so no new file can be created even though blocks are free. Identify the directory first (for example `find /var/spool/app -xdev -type f | cut -d/ -f1-5 | sort | uniq -c | sort -rn | head`).'],
        ['The disk is failing. Replace it.', false, 'Nothing in the output shows hardware errors.'],
        ['Run `rm -rf /var/spool/app/*` immediately to free space.', false, 'Unreviewed bulk deletion may remove data still needed, and a huge glob may fail. Inspect before you mutate.'],
      ],
      steps: '1. `df -h` shows blocks: 40%. 2. `df -i` shows inodes: 100%. 3. Writes need a free inode, so they fail. 4. Locate the file-heavy directory, confirm with the owner what is safe to purge, and fix the producer (rotation, TTL).',
      evidence: '`IFree 0` and `IUse% 100%` against `Use% 40%`.',
      mistakes: 'Only running `df -h`. Deleting broadly to "make space". Forgetting to fix the producer so it recurs.',
      interview: '"Capacity and inodes are separate. df -h was fine, df -i was at 100%, so a directory full of tiny files is the culprit. I find it read-only, agree what to purge, then fix the rotation."',
      related: ['infra.resources'],
    }),
    mcq({
      id: 'infra-3', module: M, level: 'practical', topic: 'Network layers', title: 'Which statements about these failures are correct?', multi: true,
      prompt: `Select **all** statements that are correct.

\`\`\`
A) curl: (6) Could not resolve host: api.internal.example
B) curl: (7) Failed to connect to 10.0.4.12 port 8443: Connection refused
C) curl: (28) Connection timed out after 5001 milliseconds
D) curl: (60) SSL certificate problem: certificate has expired
\`\`\``,
      hints: ['Ask for each: did DNS work, did TCP connect, did TLS finish?'],
      opts: [
        ['A means name resolution failed, so nothing is proven about the server being up or down.', true, 'The client never got an address. Check resolver config and the DNS record.'],
        ['B means the host answered but nothing accepts connections on port 8443 (service down, wrong port or bind address).', true, 'A refusal is an active TCP RST. The path works. Look at the listener with `ss -ltnp`.'],
        ['C proves the server process has crashed.', false, 'A timeout means packets got no answer: firewall/security group, routing or a down host are all possible. It does not prove the process state.'],
        ['D means TCP connected and TLS validation failed, so a firewall block is unlikely to be the cause.', true, 'The TLS handshake runs after TCP connects. A certificate error is a certificate or trust problem.'],
        ['B and C are the same failure and have the same fix.', false, 'Refused is fast and indicates no listener. Timed out is slow and indicates dropped packets. Different evidence and different fixes.'],
      ],
      steps: 'Place each message on the path DNS → TCP → TLS → HTTP. A fails at DNS. B and C fail at TCP in different ways. D passes TCP and fails at TLS.',
      evidence: 'The curl exit codes (6, 7, 28, 60) and wording.',
      mistakes: 'Treating "cannot connect" as one problem. Concluding "server is down" from a timeout.',
      interview: '"Resolve fails: DNS. Refused: reachable but no listener. Timeout: dropped packets. Certificate error: TCP was fine, TLS validation failed."',
      related: ['infra.network'],
    }),
    rubric({
      id: 'infra-4', module: M, level: 'practical', topic: 'Memory and OOM', title: 'Interpret a memory incident', minutes: 6,
      prompt: `A Java worker on a VM restarts every ~40 minutes. Evidence:

\`\`\`
$ free -m
               total   used   free  shared  buff/cache  available
Mem:            3911   3702     64      12         145         98
Swap:           1023   1019      4

$ dmesg -T | tail -3
[Mon 09:12:41] Out of memory: Killed process 2217 (java) total-vm:6120344kB, anon-rss:3011220kB
[Mon 09:12:41] oom_reaper: reaped process 2217 (java)
\`\`\`

In 3 to 6 sentences: state the diagnosis, what the evidence proves and does not prove, the next evidence you collect, and one safe mitigation.`,
      hints: ['Note the available column and swap.', 'Does this tell you *why* memory grew?'],
      parts: [{
        id: 'a', label: 'Your diagnosis', input: 'text', minWords: 35, placeholder: 'Diagnosis, evidence, next step, mitigation...',
        criteria: [
          crit('oom', 'Identifies kernel OOM kill from memory exhaustion', 3, { any: [/\boom\b/i, /out of memory/i, /memory (exhaust|pressure)/i] }, 'Name the OOM killer: dmesg shows "Out of memory: Killed process".', 'objective'),
          crit('mem', 'Uses available memory and swap as evidence', 2, { any: [/available/i, /swap/i, /98\b/] , atLeast: 1 }, 'Cite `available` of 98 MiB and swap nearly full.', 'objective'),
          crit('limits', 'Does not claim the root cause is proven (leak vs undersized heap vs load)', 2, { any: [/leak/i, /heap/i, /not (yet )?(prove|confirm|know)/i, /unknown/i, /could be/i, /likely|possibly|suggests/i] }, 'The evidence shows memory exhaustion, not why. Say what remains unproven (leak, heap sizing, traffic).'),
          crit('next', 'Next evidence: process memory trend, JVM heap/GC, logs or metrics over time', 3, { any: [/\brss\b/i, /\bgc\b/i, /heap/i, /trend/i, /metric/i, /journalctl/i, /ps /i, /vmstat/i, /over time/i, /graph/i] }, 'Collect trend evidence: RSS/heap/GC over time, `ps --sort=-rss`, metrics, and app logs before the crash.'),
          crit('mitigation', 'Safe mitigation (adjust heap/limits, add memory, restart with approval) without destructive actions', 2, { any: [/heap|-xmx/i, /add (more )?(memory|ram)/i, /increase (memory|ram|the limit)/i, /resize/i, /limit/i, /restart/i, /scale/i] , none: [/rm -rf/i, /kill -9 1\b/i] }, 'Offer a bounded, reversible mitigation such as raising memory or capping heap, with a monitored restart.', 'objective'),
        ],
        reference: { text: 'The kernel OOM killer terminated the java process because the host ran out of memory: available is 98 MiB, swap is almost full (1019/1023), and dmesg records the kill with an anon-rss of ~3 GB on a 3.9 GB VM. This confirms memory exhaustion as the immediate cause of the restarts, but not why memory grew: a leak, an undersized VM or heap sizing, or a traffic change are all still possible. Next I would pull the process RSS and JVM heap/GC trend from monitoring, check application logs before each kill, and see whether anything else on the host uses memory (ps --sort=-rss). As a safe mitigation I would either raise the VM memory or cap the JVM heap (-Xmx) below the host limit through a change with approval, and watch the restart interval afterwards.' },
      }],
      steps: '1. `available` 98 MiB and swap 1019/1023 MiB means no reclaimable memory left.\n2. dmesg shows the OOM killer chose java with ~3 GB resident.\n3. Proven: memory exhaustion killed the process. Not proven: why it grew.\n4. Collect trends (RSS, heap, GC), application logs and other memory consumers.\n5. Mitigate reversibly: more memory or a heap cap, then verify the restart interval grows.',
      evidence: '`available 98`, `Swap 1019/1023`, `Out of memory: Killed process 2217 (java)`.',
      mistakes: 'Blaming CPU. Saying "memory leak" as a certainty. Adding swap as the only fix. Restarting repeatedly with no trend data.',
      interview: '"The kernel killed java because the box ran out of memory. I do not know if it is a leak or sizing yet, so I pull the memory trend and GC logs, then raise or cap memory in a controlled change."',
      related: ['infra.resources'],
    }),
    order({
      id: 'infra-5', module: M, level: 'advanced', topic: 'Diagnostic ordering', title: 'Slow site for a subset of users',
      prompt: `Users in one region report the website is slow or times out. Other regions are fine. Put the investigation steps in the best order (first at the top).`,
      hints: ['Scope and facts first, risky actions last.', 'Compare working and failing paths.'],
      items: [
        ['Confirm scope and impact: which regions, since when, error rate and latency from monitoring', 'Establishes what is actually broken before spending time on theories.'],
        ['Reproduce from the failing region with `curl -w` timings to see which phase is slow (DNS, connect, TLS, first byte)', 'A timing breakdown tells you which layer to inspect.'],
        ['Compare with a working region and check recent changes (deploys, DNS, CDN, routing, certificates)', 'Differences between good and bad paths and recent changes are the highest-value hypotheses.'],
        ['Inspect regional edge/load balancer health, target health and upstream latency metrics', 'Narrows down to the component that contains the delay.'],
        ['Apply the smallest reversible mitigation, for example drain the unhealthy region at the load balancer, with approval', 'Mitigation comes after evidence and has a clear rollback.'],
        ['Verify recovery from the user side and record the timeline and follow-ups', 'Recovery must be confirmed with the same measurement that showed the problem.'],
      ],
      steps: 'Scope → reproduce and time each phase → compare good vs bad and recent changes → inspect the suspected component → minimal reversible mitigation → verify from the user view and document.',
      evidence: 'Only one region is affected, which makes a regional path or edge component more likely than a global application bug. That is a hypothesis, not a fact.',
      mistakes: 'Restarting application servers first. Declaring a root cause from one graph. Skipping verification.',
      interview: '"I scope it, time each phase of a request from the bad region, compare with a good region and recent changes, then make the smallest reversible fix and verify."',
      related: ['infra.network', 'infra.observability'],
    }),
    mcq({
      id: 'infra-6', module: M, level: 'advanced', topic: 'Observability and blast radius', title: 'Choosing evidence and acting safely', multi: true,
      prompt: `Checkout latency p99 doubled at 14:05. Error rate is flat. The checkout service calls a payment API and a managed database. Select **all** good actions.`,
      hints: ['Which signal answers "where in the request is the time spent"?'],
      opts: [
        ['Use distributed traces for slow checkout requests to see which downstream span grew.', true, 'Traces show where time is spent across services.'],
        ['Check metrics for dependency latency and saturation around 14:05 and any deploy or config change at that time.', true, 'Time-correlating metrics with changes gives testable hypotheses.'],
        ['Search logs for slow-request entries from the same window to confirm what the slow calls had in common.', true, 'Logs add event-level detail once metrics and traces narrow the scope.'],
        ['Restart the managed database to clear the latency.', false, 'Unsupported by evidence and a large blast radius: every service using the database is affected.'],
        ['Declare the payment provider as the cause because the alert fired for checkout.', false, 'The alert is a symptom of checkout. The cause needs evidence from the dependency path.'],
      ],
      steps: 'Metrics tell you that and when, traces tell you where, logs tell you what. Combine them around 14:05 and check changes. Avoid disruptive actions on shared components.',
      evidence: 'p99 doubled with a flat error rate suggests slowness, not failures. Which dependency is slow is still unknown.',
      mistakes: 'Using logs alone for latency attribution. Acting on a shared dependency without a blast-radius check.',
      interview: '"Metrics for when, traces for where, logs for what. I avoid touching the shared database until evidence points there."',
      related: ['infra.observability'],
    }),
    mcq({
      id: 'infra-7', module: M, level: 'practical', topic: 'systemctl/ps', title: 'Read the service state',
      prompt: `\`\`\`
$ systemctl status payments --no-pager
● payments.service - Payments API
     Active: activating (auto-restart) (Result: exit-code) since Mon 10:14:02; 3s ago
    Process: 4412 ExecStart=/opt/payments/run (code=exited, status=1/FAILURE)
   Main PID: 4412 (code=exited, status=1/FAILURE)
$ ps -eo pid,stat,cmd | grep '[p]ayments'
(no output)
\`\`\`
What does this prove, and what is the best next step?`,
      opts: [
        ['The unit starts, exits with status 1 and systemd keeps restarting it. No process is running at this moment. Read `journalctl -u payments` for the exit reason before changing anything.', true, 'auto-restart with `code=exited, status=1` shows a restart loop caused by the application exiting.'],
        ['The service is healthy because systemd shows it active.', false, '"activating (auto-restart)" is not running healthily. There is no process in `ps`.'],
        ['The firewall blocks the service.', false, 'The process itself keeps exiting. No network evidence.'],
        ['Disable the unit and reboot.', false, 'Loses evidence and does not address the cause.'],
      ],
      steps: '`Active: activating (auto-restart)` plus `status=1/FAILURE` means a crash loop. `ps` returns nothing at this instant. Next: `journalctl -u payments --since "15 min ago"` and the config/last change.',
      evidence: '`activating (auto-restart)`, `status=1/FAILURE`, empty `ps`.', mistakes: 'Reading "Active" as "healthy". Restarting repeatedly.', interview: '"A restart loop with exit code 1. I read the journal for the reason before any change."',
      related: ['infra.resources'],
    }),
    mcq({
      id: 'infra-8', module: M, level: 'practical', topic: 'ss and dig', title: 'Listener and DNS output', multi: true,
      prompt: `\`\`\`
$ ss -ltnp
LISTEN 0 128 127.0.0.1:8080  0.0.0.0:*  users:(("api",pid=311,fd=7))
LISTEN 0 128 0.0.0.0:22      0.0.0.0:*  users:(("sshd",pid=801,fd=3))

$ dig +short api.shop.example
10.0.9.15
$ dig +short api.shop.example @10.0.0.2
(no answer, status: SERVFAIL)
\`\`\`
Clients on other hosts get "Connection refused" on port 8080 of this server. Select **all** supported conclusions.`,
      opts: [
        ['The API listens only on 127.0.0.1:8080, so remote clients are refused. The bind address is a likely cause.', true, 'Loopback binding is not reachable from other hosts.'],
        ['The default resolver returns an address, but resolver 10.0.0.2 fails with SERVFAIL, so DNS is inconsistent between resolvers and worth checking separately.', true, 'Two resolvers give different results. That is a finding, and not necessarily the cause of this refusal.'],
        ['DNS is the cause of the connection refusal.', false, 'The name resolves via the default resolver, and a refusal means a host answered.'],
        ['The firewall is certainly dropping the packets.', false, 'A drop would time out. A refusal means an active reset from the host or a missing listener.'],
        ['sshd is misconfigured.', false, 'Port 22 is not part of this problem.'],
      ],
      steps: 'Read the local address column of `ss`. 127.0.0.1 versus 0.0.0.0. Compare resolvers for DNS. Match error type to layer.', evidence: '`127.0.0.1:8080` and the two `dig` results.', mistakes: 'Blaming DNS or the firewall for a refusal.', interview: '"Refused plus a loopback-only listener means the bind address. The resolver difference is a separate finding."',
      related: ['infra.network'],
    }),
    mcq({
      id: 'infra-9', module: M, level: 'foundational', topic: 'cloud primitives', title: 'Cloud primitives and reachability', multi: true,
      prompt: `A VM in a private subnet cannot reach a managed database in the same VPC on its port. Select **all** reasonable checks.`,
      opts: [
        ['Security group or firewall rules on the database (inbound from the VM\'s group or CIDR) and on the VM (outbound).', true, 'Security groups are the usual gate.'],
        ['The route table and network ACLs of the subnet, and whether both are in the same VPC.', true, 'Routing and ACLs can block traffic that the security group allows.'],
        ['DNS resolution of the database endpoint from the VM, and that the endpoint is the private one.', true, 'A public endpoint name may resolve to an unreachable address.'],
        ['Object storage versus block storage settings of the VM.', false, 'Storage types do not affect network reachability to a database.'],
        ['Reboot the managed database.', false, 'High blast radius, and nothing points to the database itself.'],
      ],
      steps: 'Name resolution, TCP reachability, security groups, routes and ACLs, then the service. Map who depends on the database before touching it.', evidence: 'A same-VPC private connectivity failure.', mistakes: 'Rebooting shared services first.', interview: '"VM, subnet, route, security group, DNS. I check those before touching the database."',
      related: ['infra.observability', 'infra.network'],
    }),
  ],
};
