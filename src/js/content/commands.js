// Command dictionary: important commands with option explanations. Offline, never executed by the app.
// safety: 'read-only' (safe to inspect), 'changes state' (needs intent), 'destructive' (needs approval and a preview).
const c = (tool, group, name, summary, safety, options, examples, tip) => ({ tool, group, name, summary, safety, options, examples, tip: tip || '' });

export const COMMAND_TOOLS = [
  ['linux', 'Linux'], ['text', 'Text processing'], ['network', 'Network'], ['bash', 'Bash syntax'],
  ['kubectl', 'kubectl'], ['sql', 'SQL / T-SQL'],
];

export const COMMANDS = [
  // ---------------------------------------------------------------- Linux: resources and processes
  c('linux', 'Resources', 'top', 'Live view of load, CPU split, memory and the busiest processes.', 'read-only', [
    ['-b', 'Batch mode: plain text output, usable in scripts and files.'], ['-n N', 'Stop after N refreshes (use -n1 for one snapshot).'],
    ['-o FIELD', 'Sort by a field, for example -o %MEM.'], ['-p PID', 'Show only the given process id.'], ['-u USER', 'Only processes of one user.'],
    ['Header: us/sy/wa/id', 'user, system, I/O wait, idle CPU percent. High wa means tasks wait on disk.'], ['Header: load average', 'Runnable plus uninterruptible tasks over 1, 5, 15 min. Compare with nproc.'],
  ], ['top -b -n1 | head -15'], 'Press 1 for per-core CPU, M to sort by memory, P by CPU (interactive).'),
  c('linux', 'Resources', 'free', 'Memory and swap usage.', 'read-only', [
    ['-m / -g / -h', 'Show MiB, GiB or human-readable units.'], ['-s N', 'Repeat every N seconds.'], ['available column', 'Memory usable without swapping. This is the number to read, not "free".'],
    ['buff/cache', 'Reclaimable page cache. Large values are normal.'],
  ], ['free -m'], 'Growing swap use plus small available means memory pressure.'),
  c('linux', 'Resources', 'vmstat', 'Virtual memory, CPU and I/O statistics over time.', 'read-only', [
    ['INTERVAL [COUNT]', 'vmstat 1 5 prints every second, 5 times.'], ['si / so', 'Swap in / out per second. Non-zero and sustained means memory pressure.'],
    ['r / b', 'Runnable tasks / tasks blocked on I/O.'], ['wa', 'CPU percent waiting on I/O.'], ['-s', 'One-shot table of counters.'],
  ], ['vmstat 1 5']),
  c('linux', 'Resources', 'iostat', 'Per-device I/O throughput, latency and utilisation (sysstat package).', 'read-only', [
    ['-x', 'Extended stats: await (latency), r/s, w/s, %util.'], ['-d', 'Device report only.'], ['-m', 'Throughput in MB/s.'], ['INTERVAL [COUNT]', 'iostat -x 1 3'],
    ['await', 'Average I/O wait in ms. High values show a slow device.'], ['%util', 'Near 100% means the device is saturated.'],
  ], ['iostat -x 1 3']),
  c('linux', 'Resources', 'df', 'Filesystem capacity.', 'read-only', [
    ['-h', 'Human-readable sizes.'], ['-i', 'Show inodes instead of blocks. Check this for "No space left" with free blocks.'], ['-P', 'POSIX format: one line per filesystem, good for scripts.'],
    ['-T', 'Show filesystem type.'], ['-x TYPE', 'Exclude a type, for example -x tmpfs.'],
  ], ['df -h', 'df -i /var', 'df -P / | awk \'NR==2 {print $5}\'']),
  c('linux', 'Resources', 'du', 'Disk usage of files and directories.', 'read-only', [
    ['-h', 'Human-readable.'], ['-s', 'Summary: one total per argument.'], ['-x', 'Stay on one filesystem (does not cross mount points).'], ['--max-depth=N', 'Report only N levels deep.'],
    ['| sort -h', 'Sort human-readable sizes.'],
  ], ['du -xh --max-depth=1 /var | sort -h | tail'], 'df says where it is full, du says what fills it. A large gap can mean deleted-but-open files (lsof +L1).'),
  c('linux', 'Processes', 'ps', 'Snapshot of processes.', 'read-only', [
    ['aux', 'BSD style: all processes with user, %CPU, %MEM, command.'], ['-e / -f', 'All processes, full format.'], ['-o FIELDS', 'Choose columns, for example -o pid,ppid,stat,%cpu,rss,cmd.'],
    ['--sort=-%mem', 'Sort descending by memory (use +/- before the key).'], ['-p PID', 'One process.'], ['STAT: R S D Z', 'Running, sleeping, uninterruptible (often I/O), zombie.'],
  ], ["ps -eo pid,stat,%cpu,%mem,rss,cmd --sort=-rss | head", "ps aux | grep '[n]ginx'"], 'The [n]ginx trick stops grep from matching its own process.'),
  c('linux', 'Processes', 'pgrep', 'Find processes by name or pattern.', 'read-only', [
    ['-a', 'Show the full command line.'], ['-f', 'Match against the full command line, not only the name.'], ['-u USER', 'Restrict to a user.'], ['-l', 'List name with pid.'],
  ], ['pgrep -a nginx']),
  c('linux', 'Processes', 'kill', 'Send a signal to a process.', 'changes state', [
    ['(default) / -15 / -TERM', 'SIGTERM: ask the process to stop gracefully. Try this first.'], ['-9 / -KILL', 'SIGKILL: cannot be caught, no cleanup. Last resort.'], ['-1 / -HUP', 'Often means "reload configuration".'],
    ['-0', 'Send nothing: tests if the process exists and you may signal it.'], ['-l', 'List signal names.'],
  ], ['kill 4312', 'kill -0 4312 && echo alive'], 'Exit code 137 = 128+9 (killed), 143 = 128+15 (terminated).'),
  c('linux', 'Processes', 'lsof', 'List open files and sockets.', 'read-only', [
    ['-i :PORT', 'Who uses a network port.'], ['-p PID', 'Files opened by a process.'], ['+L1', 'Open files with zero links: deleted files still holding disk space.'], ['-n -P', 'Skip DNS and port-name lookups (faster).'],
  ], ['lsof -i :8080', 'lsof +L1']),
  c('linux', 'Processes', 'dmesg', 'Kernel ring buffer messages (OOM kills, disk errors).', 'read-only', [
    ['-T', 'Human-readable timestamps.'], ['-l err,warn', 'Only these levels.'], ['-w', 'Follow new messages.'], ['| grep -i oom', 'Find out-of-memory kills.'],
  ], ['dmesg -T | grep -i -E "oom|error" | tail']),
  c('linux', 'Services', 'systemctl', 'Control and inspect systemd units.', 'read-only', [
    ['status UNIT', 'State, recent log lines, main PID. Read-only.'], ['is-active / is-enabled UNIT', 'Quick state for scripts (exit code 0 means yes).'], ['--no-pager', 'Do not open a pager (needed in scripts).'],
    ['restart UNIT', 'Stop and start. CHANGES state and drops connections.'], ['reload UNIT', 'Re-read config without stopping, if supported. Prefer over restart.'], ['list-units --failed', 'Show failed units.'],
    ['daemon-reload', 'Re-read unit files after editing them.'],
  ], ['systemctl status nginx --no-pager', 'systemctl list-units --failed'], 'Only status, is-active and list-* are read-only. restart, stop and disable change state.'),
  c('linux', 'Services', 'journalctl', 'Read the systemd journal.', 'read-only', [
    ['-u UNIT', 'Only one unit.'], ['--since / --until', 'Time window, for example --since "30 min ago".'], ['-n N', 'Last N lines.'], ['-f', 'Follow new lines.'], ['-p err', 'Priority filter (err, warning...).'],
    ['-b', 'Only since the current boot (-b -1 is the previous boot).'], ['--no-pager', 'Plain output for scripts.'], ['-k', 'Kernel messages only.'],
  ], ['journalctl -u api --since "15 min ago" --no-pager', 'journalctl -p err -b']),
  c('linux', 'Files', 'ls', 'List directory contents.', 'read-only', [
    ['-l', 'Long format: permissions, owner, size, time.'], ['-a', 'Include hidden files.'], ['-h', 'Human sizes with -l.'], ['-t / -S', 'Sort by time / size.'], ['-R', 'Recursive.'], ['-d DIR', 'Show the directory itself, not its contents.'],
    ['-rwxr-x---', 'Owner rwx, group r-x, others none. A directory needs x to be entered.'],
  ], ['ls -lah /var/log']),
  c('linux', 'Files', 'find', 'Search the filesystem by name, type, age, size.', 'read-only', [
    ['-name PATTERN', 'Match name (quote the pattern). -iname ignores case.'], ['-type f|d', 'Files or directories.'], ['-mtime +7', 'Modified more than 7 days ago (-7 less than, 7 exactly).'], ['-mmin -30', 'Modified in the last 30 minutes.'],
    ['-size +100M', 'Larger than 100 MiB.'], ['-maxdepth N', 'Do not go deeper than N levels.'], ['-xdev', 'Do not cross filesystems.'], ['-print0', 'Null-separated output for xargs -0 (safe with spaces).'],
    ['-delete / -exec', 'ACT on matches. Preview with -print first.'],
  ], ["find /var/log -type f -name '*.gz' -mtime +30 -print", "find . -maxdepth 1 -type f -name 'old*' -print"], 'Replace -delete with -print, read the list, then run it for real.'),
  c('linux', 'Files', 'chmod / chown', 'Change permissions or ownership.', 'destructive', [
    ['chmod 640 FILE', 'Octal: owner rw-, group r--, others none. 4=r, 2=w, 1=x.'], ['chmod u+x FILE', 'Symbolic: add execute for the owner.'], ['-R', 'Recursive. Dangerous on broad paths.'],
    ['chown USER:GROUP FILE', 'Change owner and group.'], ['chmod 777', 'Everyone can write. Almost never correct.'],
  ], ['chmod 640 app.conf'], 'Inspect first with ls -l and namei -l PATH. Avoid recursive changes on system directories.'),
  c('linux', 'Files', 'tar', 'Create or extract archives.', 'changes state', [
    ['-c / -x / -t', 'Create / extract / list. Use -t to preview.'], ['-f FILE', 'Archive file name.'], ['-z', 'gzip compression.'], ['-v', 'Verbose.'], ['-C DIR', 'Change into DIR before extracting.'],
  ], ['tar -tzf backup.tar.gz | head', 'tar -czf logs.tar.gz /var/log/app']),
  c('linux', 'Files', 'rm', 'Remove files.', 'destructive', [
    ['-r', 'Recursive (directories).'], ['-f', 'Force: no prompts, ignore missing files.'], ['-i', 'Ask before each removal.'], ['--', 'End of options (for names starting with -).'],
  ], ['ls -l old*   # preview first', 'rm -- "$file"'], 'Never rm -rf with an unvalidated variable: rm -rf "$dir"/ with empty $dir. Preview with ls or echo.'),
  // ---------------------------------------------------------------- Text processing
  c('text', 'Search', 'grep', 'Print lines that match a pattern.', 'read-only', [
    ['-i', 'Ignore case.'], ['-v', 'Invert: lines that do NOT match.'], ['-c', 'Count matching LINES (not matches).'], ['-n', 'Show line numbers.'], ['-r / -R', 'Recurse into directories.'], ['-E', 'Extended regex (|, +, ?, ()).'],
    ['-F', 'Fixed string, no regex.'], ['-w', 'Match whole words.'], ['-o', 'Print only the matching part.'], ['-q', 'Quiet: no output, only exit status (0 match, 1 none, 2 error).'], ['-A / -B / -C N', 'Lines of context after / before / around.'],
    ['--', 'End of options (protects file names that start with -).'],
  ], ["grep -c ' ERROR ' app.log", "grep -n -C2 'timeout' app.log", "grep -rIn --include='*.log' 'ERROR' /var/log/app"], 'grep -c returns exit status 1 when the count is 0. Handle that under set -e.'),
  c('text', 'Fields', 'awk', 'Field-based text processing language.', 'read-only', [
    ['-F SEP', 'Field separator (default: runs of whitespace).'], ['-v name=value', 'Pass a shell value in safely. Never splice values into the program text.'], ['$1 $2 ... $NF', 'Fields. $0 is the whole line, NF the field count.'],
    ['NR / FNR', 'Line number overall / per file.'], ['BEGIN { } / END { }', 'Run before the first line / after the last line.'], ['pattern { action }', 'Run the action only on matching lines.'], ['a[$1]++', 'Associative array: count by key.'],
    ['exit N', 'Set the exit status (use in END to signal results).'],
  ], ["awk '$2==\"ERROR\" {n++} END {print n+0}' app.log", "awk '{c[$2]++} END {for (k in c) print k, c[k]}' app.log"], 'print n+0 prints 0 when nothing matched; print n would print an empty line.'),
  c('text', 'Fields', 'sed', 'Stream editor for substitutions and line selection.', 'read-only', [
    ['s/old/new/g', 'Substitute. g replaces all matches on the line. Any delimiter works: s|a|b|.'], ['-n', 'Do not print automatically. Combine with the p command.'], ['-n "5,10p"', 'Print lines 5 to 10.'], ['/re/d', 'Delete matching lines.'],
    ['-E', 'Extended regex.'], ['-i', 'Edit the file IN PLACE. Changes the file; use -i.bak to keep a backup.'], ['&', 'In the replacement: the whole match.'],
  ], ["sed -n 's/.*id=\\([0-9]*\\).*/\\1/p' app.log", "sed -n '/start/,/end/p' app.log"], 'Without -i, sed only prints. With -i it rewrites the file.'),
  c('text', 'Fields', 'cut', 'Extract columns or character ranges.', 'read-only', [
    ['-d SEP', 'Delimiter (one character).'], ['-f LIST', 'Fields: 2, 2-4, 4- (from 4 to the end).'], ['-c LIST', 'Character positions.'], ['--complement', 'Everything except the selection.'],
  ], ["cut -d' ' -f4- app.log"], 'cut cannot treat runs of spaces as one separator. Use awk for that.'),
  c('text', 'Sort', 'sort', 'Sort lines.', 'read-only', [
    ['-n', 'Numeric sort.'], ['-r', 'Reverse.'], ['-k N', 'Sort by field N (with -t SEP to set the separator).'], ['-u', 'Unique lines only.'], ['-h', 'Human-readable sizes (10K, 2M).'], ['-t SEP', 'Field separator for -k.'],
  ], ['sort -rn counts.txt | head -n 3']),
  c('text', 'Sort', 'uniq', 'Collapse ADJACENT duplicate lines.', 'read-only', [
    ['-c', 'Prefix each line with its count.'], ['-d', 'Only lines that are repeated.'], ['-u', 'Only lines that are NOT repeated.'], ['-i', 'Ignore case.'],
  ], ['sort app.log | uniq -c | sort -rn | head'], 'uniq only compares neighbouring lines, so sort first.'),
  c('text', 'View', 'head / tail', 'First or last lines of a file.', 'read-only', [
    ['-n N', 'Number of lines (default 10). tail -n +5 starts at line 5.'], ['tail -f', 'Follow the file as it grows (follows the file descriptor).'], ['tail -F', 'Follow by name and keep retrying after log rotation.'], ['-c N', 'Bytes instead of lines.'],
  ], ['tail -n 100 app.log', 'tail -F /var/log/app/app.log']),
  c('text', 'View', 'wc', 'Count lines, words, bytes.', 'read-only', [['-l', 'Lines.'], ['-w', 'Words.'], ['-c', 'Bytes.'], ['-m', 'Characters.']], ['grep ERROR app.log | wc -l']),
  c('text', 'View', 'tee', 'Copy stdin to a file and to stdout.', 'changes state', [['-a', 'Append instead of overwrite.'], ['FILE', 'File to write. It is overwritten without -a, so a previous log can be lost.'], ['sudo tee FILE', 'Write a root-owned file from a pipe (sudo echo > FILE does not work because the redirect runs as you).']], ['cmd 2>&1 | tee -a run.log'], 'tee overwrites the file unless -a is used.'),
  c('text', 'Fields', 'xargs', 'Build commands from standard input.', 'changes state', [
    ['-0', 'Input is null-separated (pair with find -print0).'], ['-n N', 'Max N arguments per command.'], ['-I {}', 'Replace {} with each input item (one command per item).'], ['-P N', 'Run N commands in parallel.'], ['-r', 'Do not run if the input is empty (GNU).'],
  ], ["find . -name '*.log' -print0 | xargs -0 ls -l"], 'Preview with ls or echo before running a destructive command through xargs.'),
  c('text', 'Fields', 'tr', 'Translate or delete characters.', 'read-only', [['-d CHARS', 'Delete characters.'], ['-s CHARS', 'Squeeze repeats into one (tr -s " " collapses spaces).'], ['a-z A-Z', 'Map ranges, for example to upper case.']], ["tr -s ' ' < app.log | cut -d' ' -f1-3"]),
  // ---------------------------------------------------------------- Network
  c('network', 'HTTP', 'curl', 'Make HTTP(S) requests.', 'read-only', [
    ['-s', 'Silent: hide the progress meter.'], ['-S', 'Show errors even with -s (use -sS).'], ['-f', 'Fail with exit 22 on HTTP errors (4xx/5xx) instead of printing the body.'], ['-v', 'Verbose: DNS, connect, TLS, request and response headers.'],
    ['-I', 'HEAD request: headers only.'], ['-o FILE', 'Write the body to a file (-o /dev/null to discard).'], ['-w FORMAT', 'Print timings or status after the transfer, for example %{http_code} %{time_total}.'], ['--max-time N', 'Whole-request timeout in seconds.'],
    ['--connect-timeout N', 'Connection phase timeout.'], ['-k', 'Skip TLS verification. Diagnostic only, never a fix.'], ['-H "K: V"', 'Add a header.'], ['-X METHOD', 'Set the method. -d sends a body.'], ['-L', 'Follow redirects.'],
    ['Exit 6 / 7 / 28 / 35 / 60', 'Could not resolve host / connection refused / timeout / TLS handshake error / certificate problem.'],
  ], ['curl -fsS --max-time 5 https://example.com/health', "curl -s -o /dev/null -w '%{http_code} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_total}\\n' URL"]),
  c('network', 'DNS', 'dig', 'Query DNS servers.', 'read-only', [
    ['+short', 'Only the answer.'], ['A / AAAA / CNAME / MX / TXT / NS', 'Record type to query.'], ['@SERVER', 'Ask a specific resolver (to compare resolvers).'], ['+trace', 'Follow the delegation from the root servers.'],
    ['status: NOERROR / NXDOMAIN / SERVFAIL', 'OK / name does not exist / the resolver could not get an answer.'], ['-x IP', 'Reverse lookup.'],
  ], ['dig +short api.example.com A', 'dig api.example.com @10.0.0.2']),
  c('network', 'DNS', 'nslookup', 'Simple DNS lookup (also on Windows).', 'read-only', [['NAME [SERVER]', 'Look up NAME using SERVER, if given.'], ['-type=TYPE', 'Record type, for example -type=MX.']], ['nslookup api.example.com']),
  c('network', 'Sockets', 'ss', 'Socket statistics (modern netstat).', 'read-only', [
    ['-l', 'Listening sockets only.'], ['-t / -u', 'TCP / UDP.'], ['-n', 'Numeric ports and addresses (no lookups).'], ['-p', 'Show the owning process (needs privileges for others).'], ['-a', 'All sockets.'], ["state established", "Filter by state."],
    ["'sport = :8080'", 'Filter by source port.'], ['Local Address 127.0.0.1:PORT', 'Only reachable from this host. 0.0.0.0 or [::] means all interfaces.'],
  ], ['ss -ltnp', "ss -ltnp 'sport = :8080'", 'ss -tan state established | wc -l']),
  c('network', 'Reachability', 'ping', 'ICMP echo test.', 'read-only', [['-c N', 'Send N packets then stop.'], ['-W N', 'Wait N seconds for a reply.'], ['-i N', 'Interval between packets.']], ['ping -c 3 -W 1 10.0.0.2'], 'A failing ping does not prove a host is down: ICMP is often blocked.'),
  c('network', 'Reachability', 'nc (netcat)', 'Test TCP/UDP connectivity.', 'read-only', [['-z', 'Scan without sending data (connection test only).'], ['-v', 'Verbose result.'], ['-w N', 'Timeout in seconds.'], ['-u', 'UDP.']], ['nc -vz -w 3 db.example.internal 1433'], 'Quick check for "is the port reachable" without a client tool.'),
  c('network', 'Reachability', 'traceroute / mtr', 'Show the network path hop by hop.', 'read-only', [['-n', 'No DNS lookups (faster).'], ['-m N', 'Max hops.'], ['mtr -rwc 10', 'Report mode, wide, 10 cycles: shows loss and latency per hop.'], ['* * *', 'No reply from that hop. Often a firewall, not necessarily a failure.']], ['traceroute -n 10.1.4.9']),
  c('network', 'Reachability', 'ip', 'Show addresses, routes and links.', 'read-only', [['addr show', 'Interfaces and IP addresses.'], ['route show', 'Routing table (which gateway is used).'], ['link show', 'Interface state (UP/DOWN).'], ['route get IP', 'Which route and source address would be used.']], ['ip route get 10.0.9.15']),
  // ---------------------------------------------------------------- Bash syntax
  c('bash', 'Syntax', 'Quoting and expansion', 'How the shell treats values.', 'read-only', [
    ['"$var"', 'Expands the variable and prevents word splitting and globbing. Quote almost every expansion.'], ["'$var'", 'Single quotes: literal text, nothing expands.'], ['${var:-default}', 'Default when unset or empty.'], ['${var:?message}', 'Abort with message when unset or empty.'],
    ['${var#prefix} / ${var##prefix}', 'Remove shortest / longest matching prefix.'], ['${var%suffix} / ${var%%suffix}', 'Remove shortest / longest matching suffix.'], ['${#var}', 'Length.'], ['$(command)', 'Command substitution.'],
    ['"$@" / "$*"', 'All arguments, each kept as a separate word / joined into one string.'], ['$# $? $0 $$', 'Argument count / last exit status / script name / shell pid.'],
  ], ['file="${path##*/}"', 'echo "${1:-none}"']),
  c('bash', 'Syntax', 'Tests: [[ ]] and (( ))', 'Conditions in if/while.', 'read-only', [
    ['-f / -d / -e', 'Regular file / directory / exists.'], ['-r / -w / -x', 'Readable / writable / executable.'], ['-s', 'File exists and is not empty.'], ['-z / -n', 'String empty / not empty.'], ['== / != / =~', 'Glob match / not equal / regex match (inside [[ ]]).'],
    ['-eq -ne -lt -le -gt -ge', 'Numeric comparisons in [ ] and [[ ]]. In (( )) use == != < <= > >=.'], ['&& / ||', 'Logical and / or inside [[ ]].'], ['(( n > 5 ))', 'Arithmetic evaluation; exit status 0 when true.'],
  ], ['[[ -r "$file" && "$n" =~ ^[0-9]+$ ]] || exit 2', '(( used >= crit )) && echo CRITICAL'], '[[ ]] is Bash only. In POSIX sh use [ ] with quotes.'),
  c('bash', 'Syntax', 'set options', 'Change shell behaviour.', 'changes state', [
    ['-e', 'Exit when a command fails. Not triggered in if/while conditions or && / || lists.'], ['-u', 'Treat unset variables as errors.'], ['-o pipefail', 'A pipeline fails if ANY stage fails.'], ['-x', 'Trace each command (can leak secrets).'], ['-n', 'Syntax check only (bash -n script).'],
  ], ['set -euo pipefail'], 'Not full error handling: grep returning 1, SIGPIPE with head, and exempt contexts still need explicit handling.'),
  c('bash', 'Syntax', 'trap', 'Run a command on a signal or at exit.', 'changes state', [['EXIT', 'Runs when the shell exits for any reason.'], ['INT TERM', 'Ctrl-C and termination.'], ['ERR', 'On a failing command (with set -e semantics).'], ["trap 'cmd' SIG", 'Single quotes so the command is expanded when it runs.']], ["tmp=$(mktemp); trap 'rm -f -- \"$tmp\"' EXIT"]),
  c('bash', 'Syntax', 'read', 'Read a line into variables.', 'read-only', [['-r', 'Do not treat backslashes as escapes. Almost always use it.'], ['IFS=', 'Keep leading/trailing whitespace: while IFS= read -r line.'], ['-p PROMPT', 'Show a prompt (Bash).'], ['-t N', 'Timeout in seconds.'], ['-a ARR', 'Split into an array.']], ['while IFS= read -r line; do echo "$line"; done < "$file"']),
  c('bash', 'Syntax', 'getopts', 'Parse short options.', 'read-only', [['"n:c:"', 'Option string. A colon means the option takes a value. A leading colon gives silent error handling.'], ['$OPTARG', 'The value of the current option.'], ['$OPTIND', 'Index of the next argument; use shift $((OPTIND-1)) afterwards.'], ['?', 'The case value for an unknown option.']], ['while getopts ":n:c:" opt; do case "$opt" in n) name=$OPTARG ;; c) count=$OPTARG ;; *) exit 2 ;; esac; done']),
  c('bash', 'Syntax', 'Redirection', 'Control stdin, stdout and stderr.', 'changes state', [
    ['> / >>', 'Write stdout to a file (overwrite / append).'], ['2>', 'Write stderr to a file.'], ['> out 2>&1', 'Both streams to the same file. Order matters: 2>&1 > out leaves stderr on the terminal.'], ['&>', 'Bash shortcut for both streams (not POSIX).'],
    ['< file', 'Read stdin from a file.'], ['<<EOF', 'Here-document.'], ['>&2', 'Send this command\'s stdout to stderr (use for error messages).'], ['| ', 'Pipe stdout to the next command. |& also pipes stderr (Bash).'], ['/dev/null', 'Discard output.'],
  ], ['echo "error" >&2', 'cmd > run.log 2>&1']),
  c('bash', 'Syntax', 'Exit codes', 'Common status conventions.', 'read-only', [
    ['0', 'Success.'], ['1', 'General error. grep also returns 1 for "no match".'], ['2', 'Misuse or usage error (grep: error). Good choice for bad arguments.'], ['126 / 127', 'Not executable / command not found.'], ['130', 'Terminated by Ctrl-C (128+2).'], ['137 / 143', 'SIGKILL (128+9, often OOM) / SIGTERM (128+15).'],
  ], ['cmd; echo "exit=$?"'], 'Read $? immediately. Any command, even echo, overwrites it.'),
  // ---------------------------------------------------------------- kubectl
  c('kubectl', 'Inspect', 'kubectl get', 'List resources.', 'read-only', [
    ['-n NS / -A', 'Namespace / all namespaces.'], ['-o wide', 'More columns: node, IP.'], ['-o yaml|json', 'Full object.'], ['-o jsonpath=...', 'Extract one field.'], ['-l key=value', 'Label selector.'], ['--show-labels', 'Show labels (compare with Service selectors).'],
    ['-w', 'Watch for changes.'], ['--sort-by=.lastTimestamp', 'Sort, for example events.'], ['--field-selector status.phase=Pending', 'Filter by field.'],
  ], ['kubectl get pods -n shop -o wide', 'kubectl get events -n shop --sort-by=.lastTimestamp', 'kubectl get endpoints web -n shop']),
  c('kubectl', 'Inspect', 'kubectl describe', 'Detailed state and Events of one object.', 'read-only', [['pod NAME', 'State, Last State (reason, exit code), probes, resources, Events.'], ['node NAME', 'Capacity, allocatable, taints, conditions, allocated resources.'], ['svc / pvc / rs / resourcequota', 'Selector and ports / binding events / replica creation errors / used vs hard.'], ['Events (bottom)', 'FailedScheduling, Failed pulling, Unhealthy, BackOff... usually the fastest clue.']], ['kubectl describe pod web-7d9f -n shop']),
  c('kubectl', 'Inspect', 'kubectl logs', 'Container logs.', 'read-only', [
    ['--previous (-p)', 'Logs of the previous, crashed container instance.'], ['-c NAME', 'Choose a container in a multi-container Pod.'], ['-f', 'Follow.'], ['--tail=N', 'Last N lines.'], ['--since=15m', 'Only recent lines.'], ['-l app=web', 'All Pods matching a label.'], ['--timestamps', 'Prefix times.'],
  ], ['kubectl logs web-7d9f -n shop --previous --tail=100']),
  c('kubectl', 'Inspect', 'kubectl top', 'Current CPU and memory (needs metrics-server).', 'read-only', [['pod / node', 'Resource to show.'], ['--containers', 'Per-container usage.'], ['-n NS / -A', 'Namespace scope.'], ['--sort-by=memory', 'Sort the list.']], ['kubectl top pod -n shop --containers']),
  c('kubectl', 'Inspect', 'kubectl auth can-i', 'Check RBAC permissions without changing anything.', 'read-only', [['VERB RESOURCE', 'For example list pods.'], ['--as=system:serviceaccount:NS:SA', 'Check as a service account.'], ['--list', 'List everything the identity may do.'], ['-n NS', 'Namespace.']], ['kubectl auth can-i list pods -n shop --as=system:serviceaccount:ops:reporter']),
  c('kubectl', 'Rollouts', 'kubectl rollout', 'Inspect and manage Deployment rollouts.', 'read-only', [
    ['status deploy/NAME', 'Wait for or show progress. Read-only.'], ['history deploy/NAME [--revision=N]', 'Revisions and what changed. Read-only.'], ['undo deploy/NAME [--to-revision=N]', 'Roll back. CHANGES production; needs approval and logs first.'], ['restart deploy/NAME', 'Recreate all Pods. Destroys the evidence of old containers.'],
    ['pause / resume', 'Stop or continue a rollout in progress. Pause limits impact while investigating.'],
  ], ['kubectl rollout history deploy/web -n shop --revision=8', 'kubectl rollout undo deploy/web -n shop --to-revision=7'], 'status and history are read-only. undo, restart, pause change what is running.'),
  c('kubectl', 'Change', 'kubectl scale / apply / edit', 'Change workloads.', 'changes state', [['scale deploy/NAME --replicas=N', 'Change the replica count. More replicas can overload a shared dependency.'], ['apply -f FILE', 'Create or update from a manifest. Use --dry-run=server first.'], ['edit', 'Open the live object in an editor. Changes take effect on save.'], ['--dry-run=client|server', 'Validate without persisting.'], ['diff -f FILE', 'Show what apply would change.']], ['kubectl diff -f deploy.yaml', 'kubectl apply -f deploy.yaml --dry-run=server'], 'Prefer a reviewed manifest and dry run over interactive edit.'),
  c('kubectl', 'Change', 'kubectl delete', 'Delete resources.', 'destructive', [['pod NAME', 'The controller recreates it. You lose its logs and state.'], ['pvc NAME', 'May delete data depending on the reclaim policy. Do not do this casually.'], ['--grace-period / --force', 'Skip graceful termination. Risky for stateful workloads.']], ['kubectl get pod web-7d9f -n shop -o yaml > /tmp/evidence.yaml   # save first'], 'Collect evidence (describe, logs --previous) before deleting.'),
  c('kubectl', 'Node', 'kubectl cordon / drain', 'Take a node out of scheduling.', 'destructive', [['cordon NODE', 'Mark unschedulable. New Pods avoid it; running Pods stay.'], ['uncordon NODE', 'Make schedulable again.'], ['drain NODE --ignore-daemonsets --delete-emptydir-data', 'Evict Pods. Check PodDisruptionBudgets and blast radius first.']], ['kubectl cordon node-3'], 'A drain moves everything on the node. It needs approval.'),
  c('kubectl', 'Access', 'kubectl exec / port-forward / debug', 'Get inside or reach a Pod.', 'changes state', [['exec -it POD -- sh', 'Run a command in a container (read-only commands only when investigating).'], ['port-forward POD 8080:80', 'Tunnel a local port to the Pod for testing.'], ['debug POD -it --image=busybox --target=CONTAINER', 'Attach an ephemeral debug container.'], ['--', 'Separates kubectl flags from the command to run.']], ['kubectl port-forward svc/web 8080:80 -n shop']),
  // ---------------------------------------------------------------- SQL / T-SQL
  c('sql', 'Diagnostics', 'sys.dm_exec_requests', 'Currently running requests, with blocking and waits.', 'read-only', [['blocking_session_id', 'Non-zero: this request waits on that session. Follow the chain to the head blocker (a session that blocks others and is itself not blocked).'], ['wait_type / wait_time', 'What it waits for and for how long (LCK_M_* means a lock wait).'], ['status', 'running, runnable, suspended...'], ['total_elapsed_time', 'Milliseconds since the request started.'], ['sql_handle + sys.dm_exec_sql_text()', 'Get the statement text.']], ['SELECT session_id, blocking_session_id, wait_type, wait_time, status FROM sys.dm_exec_requests WHERE blocking_session_id <> 0;']),
  c('sql', 'Diagnostics', 'sys.dm_exec_sessions', 'All sessions: who is connected.', 'read-only', [['host_name / program_name / login_name', 'Where a connection comes from. Group by these to find a pool leak.'], ['status', 'sleeping = idle connection; running; dormant.'], ['is_user_process = 1', 'Exclude system sessions.'], ['open_transaction_count (dm_exec_sessions)', 'An idle session with an open transaction can block others.']], ['SELECT host_name, program_name, COUNT(*) AS Sessions FROM sys.dm_exec_sessions WHERE is_user_process = 1 GROUP BY host_name, program_name ORDER BY Sessions DESC;']),
  c('sql', 'Diagnostics', 'sys.dm_tran_locks', 'Locks held and requested.', 'read-only', [['resource_type', 'OBJECT, PAGE, KEY...'], ['request_mode', 'S, X, U, IX... (X = exclusive).'], ['request_status', 'GRANT or WAIT.'], ['request_session_id', 'Session holding or waiting.']], ['SELECT request_session_id, resource_type, request_mode, request_status FROM sys.dm_tran_locks WHERE request_status = \'WAIT\';']),
  c('sql', 'Diagnostics', 'SET STATISTICS IO, TIME ON', 'Print logical reads and CPU/elapsed time for statements.', 'read-only', [['IO', 'Logical reads per table: the main number to compare before/after a change.'], ['TIME', 'CPU time and elapsed time.'], ['Actual execution plan', 'Look for scans, key lookups, estimated vs actual row differences, spills.']], ['SET STATISTICS IO, TIME ON;'], 'Run in a test environment or off-peak on production.'),
  c('sql', 'Diagnostics', 'DBCC SQLPERF(LOGSPACE)', 'Transaction log size and percent used for all databases.', 'read-only', [['LOGSPACE', 'Log size (MB) and Log Space Used (%).'], ['sys.databases.log_reuse_wait_desc', 'Why the log cannot truncate: ACTIVE_TRANSACTION, LOG_BACKUP, REPLICATION, AVAILABILITY_REPLICA...']], ['DBCC SQLPERF(LOGSPACE);', 'SELECT name, log_reuse_wait_desc FROM sys.databases;']),
  c('sql', 'Diagnostics', 'Query Store', 'Built-in history of queries, plans and runtimes (per database).', 'read-only', [['sys.query_store_query / _plan / _runtime_stats', 'Views for query text, plans and statistics.'], ['Regressed Queries (SSMS)', 'Shows plan changes after a deploy.'], ['ALTER DATABASE ... SET QUERY_STORE = ON', 'Enable it. This changes the database setting.']], ['SELECT TOP (10) q.query_id, rs.avg_duration FROM sys.query_store_query q JOIN sys.query_store_plan p ON p.query_id = q.query_id JOIN sys.query_store_runtime_stats rs ON rs.plan_id = p.plan_id ORDER BY rs.avg_duration DESC;']),
  c('sql', 'Operations', 'KILL', 'Terminate a session and roll back its work.', 'destructive', [['KILL spid', 'Ends the session. A long transaction may take as long to roll back as it ran.'], ['KILL spid WITH STATUSONLY', 'Show rollback progress (read-only).']], ['KILL 52   -- only with approval, after finding the head blocker'], 'Last resort. Contact the owner first.'),
  c('sql', 'Operations', 'sqlcmd', 'Command-line SQL client.', 'read-only', [['-S server[,port]', 'Server and optional port (comma, not colon).'], ['-d DB', 'Database.'], ['-Q "query"', 'Run a query and exit.'], ['-l N', 'Login timeout in seconds.'], ['-U / -P', 'Login. Avoid -P: it puts the password in the command line and history. Use SQLCMDPASSWORD or an interactive prompt.'], ['-E', 'Windows integrated authentication.'], ['-C', 'Trust the server certificate (diagnostic only).'], ['GO', 'Batch separator understood by sqlcmd/SSMS, not by SQL Server itself.']], ['sqlcmd -S db.example.internal,1433 -d AppDb -Q "SELECT 1" -l 5']),
  c('sql', 'T-SQL', 'Generic SQL vs T-SQL', 'Dialect differences that matter.', 'read-only', [['LIMIT 5', 'Generic/MySQL/PostgreSQL. T-SQL: SELECT TOP (5) or OFFSET ... FETCH.'], ['NOW()', 'T-SQL: GETDATE(), SYSDATETIME(), CURRENT_TIMESTAMP.'], ['IFNULL', 'T-SQL: ISNULL(a,b) or ANSI COALESCE(a,b,c).'], ['||', 'T-SQL string concatenation: + or CONCAT().'], ['BEGIN TRY ... END TRY BEGIN CATCH ... END CATCH', 'T-SQL error handling. THROW re-raises.'], ['@@ROWCOUNT / @@TRANCOUNT', 'Rows affected by the last statement / open transaction depth.'], ['GO', 'Client batch separator, not T-SQL.']], ['SELECT TOP (5) * FROM Incidents ORDER BY CreatedAt DESC;']),
  c('sql', 'T-SQL', 'Transactions', 'Group changes into one atomic unit.', 'changes state', [['BEGIN TRAN', 'Start. Locks are held until COMMIT or ROLLBACK, so keep it short.'], ['COMMIT TRAN', 'Make changes permanent.'], ['ROLLBACK TRAN', 'Undo all changes in the transaction.'], ['@@ROWCOUNT guard', 'Check rows affected before COMMIT and roll back if unexpected.'], ['XACT_ABORT ON', 'Roll back the whole transaction on most runtime errors.']], ['BEGIN TRAN; UPDATE Incidents SET Status = \'Closed\' WHERE IncidentID = 42; IF @@ROWCOUNT <> 1 ROLLBACK TRAN ELSE COMMIT TRAN;']),
];
