import { mcq, order, rubric, crit } from './helpers.js';

const M = 'linux';
const LOG = `2026-03-02T10:00:01Z INFO  api request id=101 path=/orders status=200
2026-03-02T10:00:07Z ERROR api upstream timeout id=102 path=/pay
2026-03-02T10:01:15Z WARN  api slow query ms=2400
2026-03-02T10:02:30Z ERROR db connection reset id=103
2026-03-02T10:02:31Z ERROR api upstream timeout id=104 path=/pay
2026-03-02T10:03:44Z INFO  worker job done id=9`;

export default {
  id: M, day: 1, title: 'Linux troubleshooting', minutes: 45, difficulty: 'Foundational to practical', short: 'Command selection, text tools, processes, safe habits',
  objectives: [
    'Pick the right read-only command for the question and interpret its output.',
    'Filter and count log lines with grep, awk, sed, cut, sort, uniq, head and tail.',
    'Use pipes, redirection and exit status correctly, including stderr.',
    'Apply "inspect before mutate" when permissions, processes or files are involved.',
  ],
  lessons: [
    {
      id: 'linux.text', title: 'Finding things in logs', minutes: 12,
      md: `
Sample log used in the examples (\`app.log\`):

\`\`\`log
${LOG}
\`\`\`

| Goal | Command |
|---|---|
| Error lines only | \`grep ' ERROR ' app.log\` |
| Count lines | \`grep -c ' ERROR ' app.log\` |
| Count by type | \`awk '{c[$2]++} END {for (k in c) print k, c[k]}' app.log\` |
| Most frequent message | \`grep ERROR app.log \\| cut -d' ' -f4- \\| sort \\| uniq -c \\| sort -rn \\| head\` |
| Last 50 lines, follow | \`tail -n 50 app.log\`, \`tail -F app.log\` |
| Time window (ISO timestamps sort as text) | \`awk '$1 >= "2026-03-02T10:01" && $1 < "2026-03-02T10:03"' app.log\` |
| Extract a field | \`sed -n 's/.*id=\\([0-9]*\\).*/\\1/p' app.log\` |

\`uniq\` only collapses *adjacent* duplicates, so always \`sort\` first. \`grep -c\` counts matching **lines**, not matches. Quote patterns so the shell does not expand them.
`,
    },
    {
      id: 'linux.procs', title: 'Processes, ports, permissions, find and xargs', minutes: 12,
      md: `
- **Which process?** \`ps aux | grep '[n]ginx'\` (the brackets stop grep matching itself) or \`pgrep -a nginx\`.
- **Who listens on a port?** \`ss -ltnp 'sport = :8080'\`.
- **Signals:** \`kill PID\` sends SIGTERM (graceful). \`kill -9\` (SIGKILL) cannot be handled, so it skips cleanup. Use it last.
- **Permissions:** \`ls -l\` shows \`-rwxr-x---\` owner/group/other. A directory needs \`x\` to be entered. \`namei -l /path\` shows which component blocks you.
- **find + xargs:** \`find /var/log -name '*.log' -mtime +7 -print0 | xargs -0 ls -l\` (null separators survive spaces in names). Preview with \`-print\` or \`ls\` **before** adding \`-delete\` or \`rm\`.

**Streams and redirection**

| Syntax | Meaning |
|---|---|
| \`cmd > out\` | stdout to file (overwrite) |
| \`cmd >> out\` | append |
| \`cmd 2> err\` | stderr to file |
| \`cmd > out 2>&1\` | both to the same file (order matters) |
| \`cmd \\| tee out\` | show and save |

**Exit status:** \`$?\` is 0 for success and 1-255 for failure. \`grep\` returns 1 when nothing matches, which is not an error in the same sense as 2 (bad usage or file).
`,
    },
    {
      id: 'linux.safe', title: 'Safe command habits', minutes: 6,
      md: `
1. **Read before you write.** \`ls\`, \`cat\`, \`grep\`, \`systemctl status\`, \`journalctl\`, \`ss\` change nothing.
2. **Preview destructive globs.** Replace \`rm\` with \`ls\` or \`echo\` first and read the list.
3. **Scope narrowly.** \`rm -rf "$dir"/\` with an empty \`$dir\` becomes a disaster. Validate variables.
4. **Prefer reversible changes.** Copy a config before editing, use \`systemctl reload\` over \`restart\` when supported.
5. **Do not pipe to a shell** from the network, and do not paste commands you cannot explain.
6. **Record what you ran** (a terminal log or notes) so a handover has the facts.
`,
    },
  ],
  commands: [
    { cmd: "grep -c ' ERROR ' app.log", lang: 'bash', explain: 'Count matching lines. Quote the pattern.' },
    { cmd: "awk '$2==\"ERROR\" {n++} END {print n+0}' app.log", lang: 'bash', explain: 'Count ERROR lines by field. n+0 prints 0 when none match.' },
    { cmd: "cut -d' ' -f4- app.log | sort | uniq -c | sort -rn | head", lang: 'bash', explain: 'Most common messages. sort before uniq is required.' },
    { cmd: 'journalctl -u nginx --since "30 min ago" --no-pager | tail -50', lang: 'bash', explain: 'Recent service logs from systemd, bounded.' },
    { cmd: "find /var/log -type f -name '*.gz' -mtime +30 -print", lang: 'bash', explain: 'List candidates. Only after review would you add a delete step.' },
    { cmd: "ss -ltnp 'sport = :8080'", lang: 'bash', explain: 'Check whether, and which process, listens on 8080.' },
    { cmd: 'command; echo "exit=$?"', lang: 'bash', explain: 'Read the exit status immediately after the command.' },
  ],
  checklist: {
    title: 'How to reason about a command-line task',
    steps: [
      'What exact question am I answering (count, latest, who, where, why)?',
      'Which read-only command gives that evidence?',
      'What format is the data in (delimiter, timestamps, quoting)?',
      'Build the pipeline stage by stage and check each stage output.',
      'Does any step mutate state? If so, preview it first and limit the scope.',
    ],
  },
  refs: [
    { label: 'GNU Coreutils Manual', url: 'https://www.gnu.org/software/coreutils/manual/coreutils.html' },
    { label: 'Linux man-pages project', url: 'https://www.man7.org/linux/man-pages/' },
    { label: 'GNU Bash Reference Manual', url: 'https://www.gnu.org/software/bash/manual/bash.html' },
  ],
  challenges: [
    mcq({
      id: 'linux-1', module: M, level: 'foundational', topic: 'grep/awk', title: 'Count ERROR lines',
      prompt: `Using the \`app.log\` from the lesson, which command prints the number of lines whose level is ERROR?

\`\`\`log
${LOG}
\`\`\``,
      hints: ['Which option counts lines?', 'Think about whether the word ERROR could appear elsewhere in a line.'],
      opts: [
        ["`grep -c ' ERROR ' app.log`", true, 'Prints the count of matching lines (4). The surrounding spaces avoid matching ERROR inside other words.'],
        ["`grep ERROR app.log | wc -w`", false, 'Counts words, not lines.'],
        ["`cat app.log | grep -o ERROR`", false, 'Prints the matches but does not count them.'],
        ["`uniq -c app.log`", false, 'Counts adjacent identical whole lines, and every line is unique here.'],
      ],
      steps: '`grep -c` counts matching lines. An equivalent is `awk \'$2=="ERROR"{n++} END{print n+0}\' app.log`.',
      evidence: 'Four lines contain the level ERROR.',
      mistakes: 'Using `wc -w`; forgetting that `grep -c` counts lines, not occurrences.',
      interview: '"grep -c with a quoted pattern counts matching lines. If I need the exact field I use awk."',
      related: ['linux.text'],
    }),
    mcq({
      id: 'linux-2', module: M, level: 'foundational', topic: 'redirection', title: 'Where does stderr go?', multi: true,
      prompt: `Select **all** commands that write both the output and the error messages of \`backup.sh\` into \`run.log\`.`,
      hints: ['The order of `>` and `2>&1` matters.'],
      opts: [
        ['`./backup.sh > run.log 2>&1`', true, 'stdout goes to the file, then stderr is pointed at where stdout is now.'],
        ['`./backup.sh &> run.log`', true, 'Bash shortcut for the same thing (not POSIX sh).'],
        ['`./backup.sh 2>&1 > run.log`', false, 'stderr is duplicated to the terminal first, then stdout is redirected. Errors still show on screen.'],
        ['`./backup.sh > run.log`', false, 'Only stdout is saved.'],
      ],
      steps: 'Redirections are processed left to right. `2>&1` copies the *current* destination of fd 1.',
      evidence: 'Order of the redirections in each command.',
      mistakes: 'Swapping the order. Assuming `&>` works in `sh`.',
      interview: '"> file 2>&1 sends both to the file. The reverse order leaves stderr on the terminal."',
      related: ['linux.procs'],
    }),
    rubric({
      id: 'linux-3', module: M, level: 'practical', topic: 'pipelines', title: 'Top error messages in the last window', minutes: 6,
      prompt: `Write **one pipeline** that, from \`app.log\` (format: \`TIMESTAMP LEVEL component message...\`), prints the three most frequent ERROR messages with their counts. Write it as a single shell pipeline (no script needed).`,
      hints: ['Filter, cut the message, sort, count, sort by count, take the top.', '`uniq -c` needs sorted input.'],
      parts: [{
        id: 'cmd', label: 'Pipeline', input: 'code', lang: 'bash', placeholder: "grep ... | ... | head -n 3",
        criteria: [
          crit('filter', 'Filters ERROR lines', 2, { any: [/grep[^|]*\bERROR\b/, /awk[^|]*ERROR/, /sed[^|]*ERROR/] }, 'Start by selecting only ERROR lines (grep, awk or sed).', 'objective'),
          crit('cut', 'Strips timestamp/level so messages can be compared', 2, { any: [/\bcut\b[^|]*-f\s*4-|\bcut\b[^|]*-f4-/, /\bawk\b[^|]*\{[^}]*(\$4|\$\{?i)/, /sed\b[^|]*s[/|#]/] }, 'Remove varying fields (timestamp, level) so identical messages compare equal, for example `cut -d" " -f4-`.', 'objective'),
          crit('sortuniq', 'sort before uniq -c', 3, { order: [/\bsort\b/, /\buniq\s+-c\b/] }, '`uniq -c` only counts adjacent duplicates. Put `sort` before it.', 'objective'),
          crit('rank', 'Ranks by count descending and limits to 3', 3, { all: [/sort\s+-[a-z]*r[a-z]*n|sort\s+-[a-z]*n[a-z]*r/, /head\s+(-n\s*3|-3)\b/] }, 'Rank with `sort -rn` and keep three with `head -n 3`.', 'objective'),
        ],
        reference: { lang: 'bash', text: "grep ' ERROR ' app.log | cut -d' ' -f4- | sed 's/ id=[0-9]*//' | sort | uniq -c | sort -rn | head -n 3" },
      }],
      steps: '1. grep ERROR. 2. cut the message (field 4 onward). 3. optionally strip ids so equal messages group. 4. sort | uniq -c. 5. sort -rn | head -n 3.',
      evidence: 'Messages repeat with different ids (`upstream timeout id=102/104`), so the id must be removed for grouping.',
      mistakes: 'uniq without sort; grouping on the whole line including timestamps; forgetting the numeric sort flag.',
      interview: '"Filter, normalise, sort, count with uniq -c, sort numerically descending, head."',
      related: ['linux.text'],
    }),
    mcq({
      id: 'linux-4', module: M, level: 'practical', topic: 'safe commands', title: 'Which command is safe to run first?',
      prompt: `A disk is 95% full. \`/var/log\` looks like the biggest consumer. Which is the best **first** command?`,
      hints: ['Prefer read-only.'],
      opts: [
        ['`du -xh --max-depth=1 /var/log | sort -h | tail`', true, 'Read-only, stays on one filesystem (`-x`) and ranks the biggest directories.'],
        ['`rm -rf /var/log/*`', false, 'Destructive, unreviewed, and may delete logs needed for the investigation.'],
        ['`> /var/log/syslog`', false, 'Truncates a live log and destroys evidence. It may also not release space if processes hold other files.'],
        ['`kill -9 -1`', false, 'Kills every process you can signal. This is never a diagnostic step.'],
      ],
      steps: 'Measure first: `du` shows where space goes. Then decide on rotation, compression or archive with owners.',
      evidence: 'The user asked for the first command and the problem is capacity.',
      mistakes: 'Deleting before measuring; truncating logs that hold the evidence.',
      interview: '"I measure with du first, then rotate or archive in an agreed way."',
      related: ['linux.safe'],
    }),
    rubric({
      id: 'linux-5', module: M, level: 'advanced', topic: 'time window + exit codes', title: 'Time window filter with correct exit status', minutes: 7,
      prompt: `Write a short snippet (one or two commands) that prints ERROR lines from \`app.log\` between \`2026-03-02T10:01\` and \`2026-03-02T10:03\` (end exclusive) and then, **in the snippet**, exits with status 0 if at least one line was printed and 3 if none.

Timestamps are ISO-8601 so they compare correctly as text.`,
      hints: ['awk can compare strings and keep a counter.', 'Use `exit` inside the END block.'],
      parts: [{
        id: 'cmd', label: 'Snippet', input: 'code', lang: 'bash',
        criteria: [
          crit('window', 'Applies both bounds on the timestamp (start inclusive, end exclusive)', 3, { all: [/>=/, /<(?!=)/, /10:01/, /10:03/] }, 'Compare the first field against both bounds. Start `>=`, end `<`.', 'objective'),
          crit('level', 'Selects only ERROR lines', 2, { any: [/ERROR/] }, 'Also require the level to be ERROR.', 'objective'),
          crit('count', 'Counts or detects at least one match', 2, { any: [/\+\+/, /\+=\s*1/, /found\s*=\s*1/, /wc\s+-l/, /grep\s+-q/, /grep\s+-c/, /\bn\b/] }, 'Track whether anything matched (counter or flag).', 'objective'),
          crit('exit', 'Exits 0 on match and 3 on none', 3, { all: [/exit[^\n]*\b3\b/], any: [/exit\s+0/, /\?\s*0\s*:\s*3/, /\b0\s*:\s*3\b/, /exit\s*\(?\s*n\s*\?/, /exit\s+\$/, /else|\|\|/] }, 'Return distinct exit codes, for example `END{exit (n>0 ? 0 : 3)}`.', 'objective'),
        ],
        reference: { lang: 'bash', text: `awk '$1 >= "2026-03-02T10:01" && $1 < "2026-03-02T10:03" && $2 == "ERROR" {print; n++} END {exit (n > 0 ? 0 : 3)}' app.log` },
      }],
      steps: 'Filter with one awk condition, print, count, and set the exit code in END. The shell variable `$?` then reflects it.',
      evidence: 'Fixed-width ISO timestamps make string comparison equal to chronological comparison.',
      mistakes: 'Using `grep` without the time bound; exiting inside the main block after the first line; forgetting end-exclusive.',
      interview: '"awk filters by timestamp string and level, counts, and exits 0 or 3 in END."',
      related: ['linux.text', 'linux.procs'],
    }),
    order({
      id: 'linux-6', module: M, level: 'advanced', topic: 'service down', title: 'Service not listening on its port',
      prompt: `\`systemctl status api\` shows **active (running)** but clients get "Connection refused" on port 8080. Order the diagnostic steps (first at top).`,
      hints: ['Move from the process outwards to the network.'],
      items: [
        ['Confirm what is listening: `ss -ltnp \'sport = :8080\'`', 'Directly tests whether anything is bound to 8080 and by which process.'],
        ['Read the recent service logs: `journalctl -u api --since "15 min ago"`', 'Logs often state the bind address, port or error that explains the listener state.'],
        ['Check the configured port and bind address in the config (read-only `cat`/`grep`)', 'The process may listen on a different port or only on 127.0.0.1.'],
        ['Test locally and then remotely: `curl -sv http://127.0.0.1:8080/`, then from a client host', 'Separates a local binding problem from a firewall or network problem.'],
        ['Only then propose a change (fix config, or reload/restart with approval) and verify with curl', 'A change is justified by the evidence collected and is verified afterwards.'],
      ],
      steps: 'Process state is not port state. Check the listener, logs and config, test locally vs remotely, then change something and verify.',
      evidence: '"active (running)" plus "Connection refused" means the unit runs but nothing accepts connections on that address and port.',
      mistakes: 'Restarting first; assuming "running" means "serving".',
      interview: '"Running is not listening. I check ss, logs and config before any restart."',
      related: ['linux.procs'],
    }),
    mcq({
      id: 'linux-7', module: M, level: 'practical', topic: 'processes and latest logs', title: 'Identify the process and read the latest logs', multi: true,
      prompt: `A service on port 9000 seems stuck. Select **all** safe diagnostic commands.`,
      opts: [
        ["`ss -ltnp 'sport = :9000'` to see which process listens, then `ps -o pid,stat,etime,cmd -p PID`", true, 'Read-only. Shows the owner, state (D or Z flags) and uptime.'],
        ['`tail -n 100 /var/log/app/app.log` or `journalctl -u app -n 100 --no-pager`', true, 'Read-only view of the latest log lines.'],
        ['`pgrep -a app` to list matching processes with their command lines', true, 'A simple read-only way to identify processes.'],
        ['`kill -9 PID` immediately', false, 'SIGKILL skips cleanup and destroys evidence. Use only after diagnosis and approval.'],
        ['`chmod -R 777 /var/log/app` to make sure the log is readable', false, 'Insecure and not a diagnostic step.'],
      ],
      steps: 'Port to process (`ss`), process state (`ps`), then the latest logs (`tail`/`journalctl`). Signals come last, starting with SIGTERM.', evidence: 'Only the first three are read-only.', mistakes: 'kill -9 first. Broad chmod.', interview: '"ss to find the owner, ps for its state, tail the logs, and only then consider a graceful signal."',
      related: ['linux.procs', 'linux.safe'],
    }),
  ],
};
