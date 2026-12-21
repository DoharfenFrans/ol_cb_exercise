import { mcq, order, rubric, crit } from './helpers.js';

const M = 'bash';

// Reference scripts are validated against real bash in tests/bash-reference.test.js.
export const REF_ARGS = `#!/usr/bin/env bash
# usage: greet.sh -n NAME [-c COUNT]
set -euo pipefail

usage() { echo "usage: $0 -n NAME [-c COUNT]" >&2; }

name=""
count=1
while getopts ":n:c:" opt; do
  case "$opt" in
    n) name=$OPTARG ;;
    c) count=$OPTARG ;;
    *) usage; exit 2 ;;
  esac
done

if [[ -z "$name" ]]; then
  echo "error: -n NAME is required" >&2
  usage
  exit 2
fi
if ! [[ "$count" =~ ^[1-9][0-9]*$ ]]; then
  echo "error: COUNT must be a positive integer" >&2
  exit 2
fi

for ((i = 1; i <= count; i++)); do
  echo "hello, $name"
done
`;

export const REF_COUNT = `#!/usr/bin/env bash
# usage: count-errors.sh LOGFILE   (prints number of ERROR lines)
set -u

if [[ $# -ne 1 ]]; then
  echo "usage: $0 LOGFILE" >&2
  exit 2
fi
file=$1
if [[ ! -r "$file" ]]; then
  echo "error: cannot read '$file'" >&2
  exit 2
fi

# grep -c prints 0 and exits 1 when nothing matches, so do not treat that as failure
count=$(grep -c -E '(^|[[:space:]])ERROR([[:space:]]|$)' -- "$file" || true)
echo "$count"
`;

export const REF_HEALTH = `#!/usr/bin/env bash
# usage: health.sh PATH WARN_PCT CRIT_PCT
# exit 0 OK, 1 WARNING, 2 CRITICAL, 3 usage/unknown
set -u

if [[ $# -ne 3 ]]; then
  echo "usage: $0 PATH WARN_PCT CRIT_PCT" >&2
  exit 3
fi
path=$1 warn=$2 crit=$3

for v in "$warn" "$crit"; do
  if ! [[ "$v" =~ ^[0-9]+$ ]] || (( v > 100 )); then
    echo "UNKNOWN: thresholds must be integers 0-100" >&2
    exit 3
  fi
done
if (( warn >= crit )); then
  echo "UNKNOWN: WARN_PCT must be lower than CRIT_PCT" >&2
  exit 3
fi
if [[ ! -e "$path" ]]; then
  echo "UNKNOWN: $path does not exist" >&2
  exit 3
fi

used=$(df -P -- "$path" | awk 'NR==2 {gsub("%","",$5); print $5}')
if [[ -z "$used" ]]; then
  echo "UNKNOWN: could not read usage for $path" >&2
  exit 3
fi

if (( used >= crit )); then
  echo "CRITICAL: $path at \${used}%"; exit 2
elif (( used >= warn )); then
  echo "WARNING: $path at \${used}%"; exit 1
fi
echo "OK: $path at \${used}%"
`;

export const REF_RETRY = `#!/usr/bin/env bash
# usage: retry.sh MAX_ATTEMPTS DELAY_SECONDS COMMAND [ARGS...]
set -u

if [[ $# -lt 3 ]]; then
  echo "usage: $0 MAX_ATTEMPTS DELAY_SECONDS COMMAND [ARGS...]" >&2
  exit 2
fi
max=$1 delay=$2
shift 2
if ! [[ "$max" =~ ^[1-9][0-9]*$ && "$delay" =~ ^[0-9]+$ ]]; then
  echo "error: MAX_ATTEMPTS must be >= 1 and DELAY a non-negative integer" >&2
  exit 2
fi

log() { printf '%s %s\\n' "$(date -u +%FT%TZ)" "$*" >&2; }

attempt=1
while (( attempt <= max )); do
  if "$@"; then
    log "attempt $attempt/$max: success"
    exit 0
  fi
  rc=$?
  log "attempt $attempt/$max: failed (exit $rc)"
  if (( attempt < max )); then sleep "$delay"; fi
  attempt=$((attempt + 1))
done
log "giving up after $max attempts"
exit 1
`;

export const FLAWED = `#!/bin/bash
LOGDIR=$1
cd $LOGDIR
rm -rf $LOGDIR/old*
files=$(ls *.log)
for f in $files; do
  errors=$(grep ERROR $f | wc -l)
  echo $f has $errors errors
done
curl -s http://localhost:8080/health | grep -q ok
echo "health check done"`;

export default {
  id: M, day: 1, title: 'Bash scripting', minutes: 100, difficulty: 'Practical to advanced', short: 'Safe scripts: quoting, args, loops, exit codes, retries',
  objectives: [
    'Write scripts that validate input, quote every expansion and return meaningful exit codes.',
    'Use conditionals, case, loops, functions, getopts and text-processing pipelines correctly.',
    'Explain what `set -euo pipefail` does, and where it does not help.',
    'Spot and fix quoting, pipeline-status and unsafe-assumption bugs, and avoid `eval`.',
  ],
  lessons: [
    {
      id: 'bash.basics', title: 'Variables, quoting, arguments', minutes: 18,
      md: `
\`\`\`bash
#!/usr/bin/env bash
name="web server"             # no spaces around =
echo "$name"                  # quote expansions: keeps spaces, blocks globbing
echo "\${name:-default}"       # default when unset or empty
echo "\${#name}"               # length
file="\${path##*/}"            # strip longest prefix up to /  (basename)
today=$(date +%F)             # command substitution, prefer $() over backticks
echo "$# args; first: \${1:-none}"
for a in "$@"; do echo "$a"; done   # "$@" preserves each argument
\`\`\`

**Quote every expansion** unless you *want* word splitting and globbing. Unquoted \`$file\` with a space in the value becomes two arguments, and \`*\` expands to filenames. Single quotes prevent all expansion.

**Arguments:** \`$1..$9\` positional, \`$#\` count, \`"$@"\` each argument preserved, \`$0\` script name, \`$?\` last status.

**Validate early:** check argument count, check files exist and are readable, check numbers with \`[[ $x =~ ^[0-9]+$ ]]\`. Print errors to stderr (\`>&2\`) and exit with a non-zero status.
`,
      deep: '`[[ ... ]]` is a Bash keyword (no word splitting, supports `=~` and `&&`). `[ ... ]` / `test` is the POSIX form and needs quoting. In `sh` (dash) `[[`, arrays, `<(...)`, `&>` and `${var//x/y}` may not exist.',
    },
    {
      id: 'bash.control', title: 'Conditionals, loops, functions, getopts', minutes: 20,
      md: `
\`\`\`bash
if [[ -f "$file" && -r "$file" ]]; then echo ok; elif [[ -d "$file" ]]; then echo dir; else echo missing; fi

case "$1" in
  start|up) echo starting ;;
  stop)     echo stopping ;;
  *)        echo "usage: $0 {start|stop}" >&2; exit 2 ;;
esac

while IFS= read -r line; do echo "$line"; done < "$file"   # -r and IFS= preserve content
for ((i=1; i<=3; i++)); do echo "$i"; done
(( count > 5 )) && echo big                                  # arithmetic test

check() { local host=$1; ping -c1 -W1 "$host" >/dev/null 2>&1; }   # function returns exit status
if check example.com; then echo up; fi
\`\`\`

| Test | Meaning |
|---|---|
| \`-f\` / \`-d\` / \`-e\` | regular file / directory / exists |
| \`-r\` / \`-w\` / \`-x\` | readable / writable / executable |
| \`-z\` / \`-n\` | string empty / non-empty |
| \`-eq -ne -lt -gt\` or \`(( ))\` | numeric comparison |
| \`==\` / \`=~\` inside \`[[ ]]\` | glob match / regex match |

Use **getopts** for flags (\`getopts ":n:c:" opt\`). Functions return a status with \`return N\`, and output via stdout.
`,
    },
    {
      id: 'bash.safety', title: 'Exit codes, set -euo pipefail, traps, retries', minutes: 22,
      md: `
\`set -e\` exits on many failing commands. \`set -u\` errors on unset variables. \`set -o pipefail\` makes a pipeline fail if **any** stage fails.

**Caveats, so do not treat it as full error handling:**
- \`set -e\` is ignored inside \`if\` conditions, \`&&\`/\`||\` lists, and \`while\` conditions, and it behaves unexpectedly in functions called in such contexts.
- \`grep\` returns 1 for "no match". Under \`set -e\` that kills the script unless you handle it (\`|| true\`, or test it in an \`if\`).
- \`cmd | head\` can fail with SIGPIPE under \`pipefail\`.
- It does not tell you *what* failed. Check critical commands explicitly and write a message.

**Cleanup with trap**

\`\`\`bash
tmp=$(mktemp)
trap 'rm -f -- "$tmp"' EXIT          # runs on normal exit and most failures
\`\`\`

**Bounded retries with logging**

\`\`\`bash
for attempt in 1 2 3; do
  if curl -fsS --max-time 5 "$url" >/dev/null; then exit 0; fi
  echo "attempt $attempt failed" >&2
  sleep 2
done
exit 1
\`\`\`

**Idempotency:** running the script twice leaves the same result (\`mkdir -p\`, check before create). **Timeouts:** \`timeout 10 cmd\`, \`curl --max-time\`. **Never \`eval\` untrusted input**: it executes data as code. Use arrays (\`cmd=(ls -l "$dir"); "\${cmd[@]}"\`) instead.
`,
    },
    {
      id: 'bash.text', title: 'Text processing and log analysis', minutes: 20,
      md: `
\`\`\`bash
count=$(grep -c ' ERROR ' -- "$file" || true)          # lines, with no-match handled
awk -v svc="$svc" '$3 == svc && $2 == "ERROR" {n++} END {print n+0}' "$file"
sed -n '/start/,/end/p' "$file"                       # range
sort "$file" | uniq -c | sort -rn | head -n 5
while IFS= read -r line; do [[ $line == \\#* ]] && continue; echo "$line"; done < "$file"
\`\`\`

- Pass shell values into awk with \`-v name="$value"\`. Never splice them into the awk program text.
- A **filename with spaces** works if you quote it: \`"$file"\`, and use \`--\` before it when it could start with \`-\`.
- Handle **empty files** (counts should be 0, not blank) and **malformed lines** (skip and count them, do not crash).
- Count into a variable, then compare numerically with \`(( ))\`.
`,
    },
    {
      id: 'bash.portability', title: 'Bash vs POSIX sh, and injection risks', minutes: 10,
      md: `
Use \`#!/usr/bin/env bash\` when you use Bash features. If a script must run under \`sh\` (Alpine, \`dash\`), avoid \`[[ ]]\`, arrays, \`(( ))\`, \`&>\`, process substitution and \`local\` assumptions, and test with \`dash -n script.sh\` or \`shellcheck -s sh\`.

**Injection:** if user input reaches \`eval\`, \`bash -c "..."\`, \`sh -c "$input"\`, or an unquoted expansion used as a command, the input can run commands. Safer: pass arguments as separate words (\`cmd "$input"\`), validate with an allow-list regex, and use \`--\` to stop option parsing.
`,
    },
  ],
  commands: [
    { cmd: 'bash -n script.sh', lang: 'bash', explain: 'Syntax check without running anything.' },
    { cmd: 'shellcheck script.sh', lang: 'bash', explain: 'Static analysis for quoting and common bugs (if installed).' },
    { cmd: 'bash -x script.sh', lang: 'bash', explain: 'Trace each command as it runs, useful for debugging. Do not use on scripts that print secrets.' },
    { cmd: '[[ "$n" =~ ^[0-9]+$ ]] || { echo "not a number" >&2; exit 2; }', lang: 'bash', explain: 'Validate an integer and fail with a usage-style status.' },
    { cmd: 'count=$(grep -c "ERROR" -- "$file" || true)', lang: 'bash', explain: 'Count lines safely under set -e.' },
    { cmd: "trap 'rm -f -- \"$tmp\"' EXIT", lang: 'bash', explain: 'Clean up a temp file however the script ends.' },
    { cmd: 'timeout 10 curl -fsS "$url" >/dev/null', lang: 'bash', explain: 'Bound the runtime of a network call.' },
  ],
  checklist: {
    title: 'How to reason about a script task',
    steps: [
      'Write down inputs, outputs, and the exit codes you will document.',
      'Handle bad input first: wrong argument count, missing or unreadable file, non-numeric value.',
      'Quote every expansion. Use "$@" and arrays rather than building command strings.',
      'Decide what "nothing found" and "tool failed" mean, and give them different results.',
      'Bound loops and retries. Log each attempt to stderr.',
      'Run `bash -n`, then test with edge cases: empty file, spaces in names, malformed lines.',
    ],
  },
  refs: [
    { label: 'GNU Bash Reference Manual', url: 'https://www.gnu.org/software/bash/manual/bash.html' },
    { label: 'GNU Coreutils Manual', url: 'https://www.gnu.org/software/coreutils/manual/coreutils.html' },
    { label: 'Linux man-pages project', url: 'https://www.man7.org/linux/man-pages/' },
  ],
  challenges: [
    mcq({
      id: 'bash-1', module: M, level: 'foundational', topic: 'quoting', title: 'Why quote "$file"?',
      prompt: `\`file="Q1 report.txt"\`. What happens with \`wc -l $file\` and why is \`wc -l "$file"\` correct?`,
      hints: ['How many words does the shell produce after expansion?'],
      opts: [
        ['Unquoted, the value is word-split into two arguments (`Q1` and `report.txt`), so wc looks for two files. Quoted, it stays one argument.', true, 'Word splitting happens on unquoted expansions.'],
        ['There is no difference. Quotes are only for style.', false, 'Quoting changes the number of arguments the command receives.'],
        ['Unquoted works, but quoted prints an error.', false, 'The reverse of the real behaviour.'],
        ['Only single quotes (`\'$file\'`) work because double quotes expand variables.', false, 'Double quotes expand variables and block splitting, which is what we need. Single quotes would pass the literal text `$file`.'],
      ],
      steps: 'Unquoted expansions undergo word splitting and globbing. Double quotes suppress both but still expand the variable.',
      evidence: 'The value contains a space.',
      mistakes: 'Assuming quoting is optional. Using single quotes and getting the literal `$file`.',
      interview: '"Double quote every expansion so values with spaces or globs stay one argument."',
      related: ['bash.basics'],
    }),
    rubric({
      id: 'bash-2', module: M, level: 'foundational', topic: 'arguments', title: 'Parse arguments and validate required input', minutes: 12,
      prompt: `**Task 1: argument parsing.** Write \`greet.sh\` that accepts \`-n NAME\` (required) and \`-c COUNT\` (optional positive integer, default 1) and prints \`hello, NAME\` COUNT times.

Behaviour:
- Missing \`-n\`: message on stderr, usage, exit **2**.
- COUNT not a positive integer (\`abc\`, \`0\`, \`-1\`): message on stderr, exit **2**.
- Unknown flag: usage, exit **2**.
- Names with spaces (\`-n "Ada Lovelace"\`) must work.`,
      hints: ['`getopts ":n:c:" opt` with a `case`.', 'Validate COUNT with `[[ $count =~ ^[1-9][0-9]*$ ]]`.'],
      parts: [{
        id: 'script', label: 'greet.sh', input: 'code', lang: 'bash', placeholder: '#!/usr/bin/env bash\n',
        criteria: [
          crit('shebang', 'Has a shebang', 1, { any: [/^#!\s*\/(usr\/)?bin\/(env\s+)?(ba)?sh/m] }, 'Start with `#!/usr/bin/env bash`.', 'style'),
          crit('parse', 'Parses options (getopts or a while/case over "$1")', 3, { any: [/getopts/, /while\s+(\[\[|\()?[^\n]*\$#/, /case\s+"?\$\{?1/] }, 'Use `getopts` or a `while` loop with `case` and `shift`.', 'objective'),
          crit('required', 'Checks that NAME is present', 3, { any: [/-z\s+"?\$\{?name/i, /\[\[\s*!\s*-n/, /-z\s+"\$/, /\$\{name:\?/i, /\$\{[a-z_]+:\?/i] }, 'Test the required value with `[[ -z "$name" ]]` and fail.', 'objective'),
          crit('numeric', 'Validates COUNT as a positive integer', 3, { any: [/=~\s*\^?\[?\[?1-9/, /=~\s*\^\[0-9\]\+/, /\[\[:digit:\]\]/, /grep\s+-[Eq]+\s+'\^\[?0?-?9/, /case[^\n]*\[!0-9\]/], all: [/exit\s+2/] }, 'Validate with a regex like `^[1-9][0-9]*$` and exit 2 on failure.', 'objective'),
          crit('stderr', 'Errors go to stderr', 2, { any: [/>&2/] }, 'Write errors with `echo "..." >&2`.', 'objective'),
          crit('exit', 'Uses exit code 2 for usage errors', 2, { all: [/exit\s+2/] }, 'Exit with 2 for invalid usage as specified.', 'objective'),
          crit('quote', 'Quotes the name when printing and loops COUNT times', 3, { all: [/"[^"\n]*\$\{?(name|NAME|OPTARG)\}?[^"\n]*"/, /for\b|while\b|seq\b/] }, 'Quote `"$name"` and loop with `for ((i=1;i<=count;i++))`.', 'objective'),
          crit('unsafe', 'Avoids eval', 1, { none: [/\beval\b/] }, 'Do not use eval.', 'style'),
        ],
        reference: { lang: 'bash', text: REF_ARGS },
      }],
      steps: 'Loop over options with getopts. Store values. After parsing, check required values and the numeric format, then loop. Anything invalid prints to stderr and exits 2.',
      evidence: 'The spec defines both the stderr behaviour and exit code 2.',
      mistakes: 'Using `[ $count -gt 0 ]` with non-numbers (it errors). Not quoting the name. Printing errors on stdout. Using exit 1 where the spec says 2.',
      interview: '"getopts for flags, validate required and numeric input before doing work, errors to stderr, distinct exit code for usage errors."',
      related: ['bash.basics', 'bash.control'],
    }),
    rubric({
      id: 'bash-3', module: M, level: 'practical', topic: 'log analysis', title: 'Count errors without breaking on spaces', minutes: 12,
      prompt: `**Task 2: log analysis.** Write \`count-errors.sh LOGFILE\` that prints the number of lines with the level \`ERROR\` as a single integer.

Requirements:
- Exactly one argument, otherwise usage on stderr and exit **2**.
- File missing or unreadable: message on stderr, exit **2**.
- Must work for \`"my app.log"\` (space in the name) and for an empty file (prints \`0\`).
- A file with no matches must still print \`0\` and exit 0.

Sample line: \`2026-03-02T10:00:07Z ERROR api upstream timeout\`.`,
      hints: ['`grep -c` returns 1 when the count is 0.', 'Quote `"$file"` and use `--`.'],
      parts: [{
        id: 'script', label: 'count-errors.sh', input: 'code', lang: 'bash',
        criteria: [
          crit('argc', 'Validates the argument count', 2, { any: [/\$#\s*(-ne|!=|-lt|-gt|-eq)/, /\(\(\s*\$#\s*(!=|<|>|==)/, /\$\{1:\?/, /\$\{1:-\}/ ] }, 'Check `$#` is exactly 1 and exit 2 otherwise.', 'objective'),
          crit('readable', 'Checks the file exists and is readable', 3, { any: [/-r\s+"?\$/, /-f\s+"?\$/, /-e\s+"?\$/] }, 'Test `[[ -r "$file" ]]` before reading.', 'objective'),
          crit('exit2', 'Exits 2 for usage/file errors', 2, { all: [/exit\s+2/] }, 'Use exit 2 as specified.', 'objective'),
          crit('count', 'Counts ERROR lines', 3, { any: [/grep\s+[^\n]*-[a-zA-Z]*c[a-zA-Z]*\b[^\n]*ERROR|grep[^\n]*ERROR[^\n]*\s-[a-zA-Z]*c\b/, /awk[^\n]*ERROR/, /grep[^\n|]*ERROR[^\n]*\|\s*wc\s+-l/] }, 'Count with `grep -c` or `awk`.', 'objective'),
          crit('nomatch', 'Handles "no match" (grep exit 1) so the count is 0, not an error', 3, { any: [/\|\|\s*(true|:|echo\s+0)/, /\bawk\b[^\n]*(n\s*\+\s*0|\+\s*0|print\s+n\+0|print\s+\(?n)/, /\|\s*wc\s+-l/, /if\s+(!\s*)?[^\n]*grep/, /\bawk\b[^\n]*END/], none: [] }, 'grep -c exits 1 on zero matches. Use `|| true` or count with awk/wc so the script prints 0.', 'objective'),
          crit('quote', 'Quotes the filename (spaces)', 3, { any: [/"\$\{?(file|1|log|logfile|f)\}?"/i] , none: [/grep[^\n"]*\$file\b(?!")/ ] }, 'Always write "$file" so names with spaces stay one argument.', 'objective'),
          crit('noeval', 'No eval, no backticks around user input', 1, { none: [/\beval\b/] }, 'Avoid eval.', 'style'),
        ],
        reference: { lang: 'bash', text: REF_COUNT },
      }],
      steps: 'Validate argument count and readability → `grep -c` with a quoted file and `|| true` → print the number.',
      evidence: 'The spec demands 0 and exit 0 for no matches, which collides with grep -c exit status 1.',
      mistakes: 'Unquoted `$1`. `set -e` plus grep -c killing the script on zero matches. Matching ERROR inside other words such as `NOERROR`.',
      interview: '"I validate input, quote the filename, and handle grep returning 1 for zero matches."',
      related: ['bash.text', 'bash.safety'],
    }),
    rubric({
      id: 'bash-4', module: M, level: 'practical', topic: 'health check', title: 'Disk/service health check with thresholds and exit codes', minutes: 14,
      prompt: `**Task 3: health check.** Write \`health.sh PATH WARN_PCT CRIT_PCT\` that reports disk usage for PATH using \`df -P\`.

Exit codes (document them in a comment):
- **0** OK (usage below WARN)
- **1** WARNING (usage ≥ WARN and < CRIT)
- **2** CRITICAL (usage ≥ CRIT)
- **3** UNKNOWN (wrong argument count, thresholds not integers 0-100, WARN ≥ CRIT, or PATH missing)

Print one line, for example \`WARNING: /var at 83%\`. Errors go to stderr.`,
      hints: ['`df -P -- "$path" | awk \'NR==2{gsub("%","",$5); print $5}\'`', 'Validate the thresholds *before* using them in `(( ))`.'],
      parts: [{
        id: 'script', label: 'health.sh', input: 'code', lang: 'bash',
        criteria: [
          crit('args', 'Validates argument count', 2, { any: [/\$#\s*(-ne|!=|-lt|-eq)/, /\(\(\s*\$#\s*(!=|<)/] }, 'Check `$#` is 3.', 'objective'),
          crit('ints', 'Validates thresholds as integers', 3, { any: [/=~\s*\^?\[0-9\]\+/, /\[\[:digit:\]\]/, /\[0-9\]/] }, 'Use `[[ $v =~ ^[0-9]+$ ]]` before arithmetic.', 'objective'),
          crit('order', 'Rejects WARN >= CRIT', 2, { any: [/warn\w*\s*(-ge|>=)\s*\$?\{?crit/i, /\(\(\s*\$?\{?warn\w*\s*>=\s*\$?\{?crit/i, /-ge\s+"?\$\{?crit/i] }, 'Compare the two thresholds and exit 3 if WARN is not lower.', 'objective'),
          crit('df', 'Reads usage with df -P (portable output)', 3, { all: [/\bdf\b[^\n]*-[a-zA-Z]*P/] }, 'Use `df -P` so each filesystem is one line.', 'objective'),
          crit('compare', 'Numeric comparisons for CRIT first, then WARN', 3, { all: [/(-ge|>=)/], order: [/(used|usage|pct|percent|use)\w*[^\n]*(>=|-ge)[^\n]*crit/i, /(used|usage|pct|percent|use)\w*[^\n]*(>=|-ge)[^\n]*warn/i] }, 'Check CRITICAL before WARNING so a high value is not reported as WARNING.', 'objective'),
          crit('codes', 'Uses exit codes 0/1/2/3', 4, { all: [/exit\s+1/, /exit\s+2/, /exit\s+3/] , any: [/exit\s+0/, /OK/] }, 'Return 1, 2 and 3 for WARNING, CRITICAL and UNKNOWN.', 'objective'),
          crit('missing', 'Checks the path exists', 2, { any: [/-e\s+"?\$/, /-d\s+"?\$/, /-f\s+"?\$/] }, 'Test the path with `[[ -e "$path" ]]`.', 'objective'),
          crit('stderr', 'Errors on stderr and quoting', 2, { all: [/>&2/, /"\$\{?(path|p|dir|mount|target|1)\}?"/i] }, 'Send errors to stderr and quote "$path".', 'style'),
        ],
        reference: { lang: 'bash', text: REF_HEALTH },
      }],
      steps: 'Validate → read usage → compare against CRIT, then WARN → print one line → exit with the documented code.',
      evidence: 'Four distinct outcomes need four distinct exit codes. UNKNOWN is separate from CRITICAL so monitoring can tell "broken check" from "broken disk".',
      mistakes: 'Comparing strings like `83%`. Checking WARN before CRIT. Using exit 1 for everything. Using arithmetic on unvalidated input.',
      interview: '"Validate, parse df -P, check critical first, and return 0/1/2/3 so the monitoring system can act on the code."',
      related: ['bash.control', 'bash.safety'],
    }),
    rubric({
      id: 'bash-5', module: M, level: 'advanced', topic: 'retries', title: 'Bounded retry with logging', minutes: 14,
      prompt: `**Task 4 (advanced): retry a failing health endpoint.** Write \`retry.sh MAX_ATTEMPTS DELAY_SECONDS COMMAND [ARGS...]\`.

- Run the command up to MAX_ATTEMPTS times, waiting DELAY_SECONDS between attempts (no wait after the last).
- Log each attempt with timestamp, attempt number and exit status to **stderr**.
- Exit **0** on the first success. Exit **1** if all attempts fail. Exit **2** on bad usage (fewer than 3 args, MAX < 1, DELAY not a non-negative integer).
- The loop must be **bounded** and must run COMMAND with its arguments intact (arguments may contain spaces).

Example: \`./retry.sh 3 2 curl -fsS --max-time 5 https://health.example.internal/ready\``,
      hints: ['`shift 2` and then run `"$@"`.', 'Capture the status immediately: `rc=$?`.'],
      parts: [{
        id: 'script', label: 'retry.sh', input: 'code', lang: 'bash',
        criteria: [
          crit('validate', 'Validates arguments and numbers, exit 2', 3, { all: [/exit\s+2/], any: [/\$#\s*(-lt|<|-ne)/, /\(\(\s*\$#\s*</] }, 'Check the argument count and numeric values; exit 2.', 'objective'),
          crit('bounded', 'Bounded loop (counter compared with MAX)', 4, { any: [/for\s*\(\(\s*\w+\s*=\s*1\s*;\s*\w+\s*<=\s*\$?\{?\w*(max|attempts|tries|retries|n)\w*/i, /while\s*\(\(\s*\$?\w+\s*<=?\s*\$?\{?\w*(max|attempts|tries|retries|n)/i, /for\s+\w+\s+in\s+\$\(seq\s+1\s+"?\$/, /\[\[?\s*"?\$\{?\w+\}?"?\s*-(le|lt)\s+"?\$\{?\w*(max|attempts|tries|retries|n)/i] , none: [/while\s+true\s*;?\s*do(?![\s\S]*(break|exit))/, /while\s+:\s*;?\s*do(?![\s\S]*(break|exit))/] }, 'Use a counter loop that cannot run forever.', 'objective'),
          crit('args', 'Runs the command with "$@" (arguments intact)', 3, { any: [/"\$@"\s*(;|\)|\]|&&|\|\||>|$)/m, /"\$@"/] , none: [/\beval\b/, /\$\*(?!")/] }, 'Run `"$@"` after `shift 2` so arguments with spaces survive.', 'objective'),
          crit('shift', 'Shifts off MAX and DELAY before running', 2, { any: [/\bshift\s+2\b/, /\$\{@:3\}/, /"\$\{@:3\}"/] }, 'Use `shift 2` so only the command remains in "$@".', 'objective'),
          crit('log', 'Logs each attempt to stderr with timestamp and status', 3, { all: [/>&2/, /date/] , any: [/\$\?|rc|status/i] }, 'Log with `date`, the attempt number and exit status, to stderr.', 'objective'),
          crit('sleep', 'Sleeps between attempts (not after the last)', 2, { any: [/\bsleep\b/] }, 'Use `sleep "$delay"`, skipped after the last attempt.', 'objective'),
          crit('exits', 'Exit 0 on success, 1 when exhausted', 3, { all: [/exit\s+1/], any: [/exit\s+0/, /return\s+0/] }, 'Return 0 on success and 1 after the final failure.', 'objective'),
        ],
        reference: { lang: 'bash', text: REF_RETRY },
      }],
      steps: '1. Validate. 2. `shift 2`. 3. Loop attempt=1..max. 4. Run `"$@"`, capture status. 5. Log. 6. Sleep unless last. 7. Exit 1 at the end.',
      evidence: 'The spec stresses bounded attempts and intact arguments.',
      mistakes: '`while true` with no break. Running `$cmd` as an unquoted string. Checking `$?` after another command (like `echo`) overwrote it. Sleeping after the final failure. `set -e` aborting before the loop can log.',
      interview: '"Bounded for-loop, command run as "$@", status captured immediately, logs on stderr, exit 0 or 1."',
      related: ['bash.safety'],
    }),
    rubric({
      id: 'bash-6', module: M, level: 'advanced', topic: 'debugging', title: 'Debug a flawed script', minutes: 10,
      prompt: `This script should print the number of ERROR lines in every \`*.log\` file of a directory, delete log files named \`old*\`, and check a local health endpoint. List **at least five defects** and show a corrected script.

\`\`\`bash
${FLAWED}
\`\`\``,
      hints: ['Look at every unquoted expansion.', 'What if `$1` is empty when `rm -rf $LOGDIR/old*` runs?', '`grep -q ok` in a pipeline: what does the script do with the result?'],
      parts: [
        {
          id: 'defects', label: 'Defects found', input: 'text', minWords: 30,
          criteria: [
            crit('empty', 'Unvalidated $1 / empty LOGDIR makes `rm -rf /old*` or `cd` go somewhere unintended', 3, { any: [/\$1/, /logdir/i, /argument/i, /empty/i, /validate/i, /unset/i] , all: [/(empty|unset|valid|missing|check)/i] }, 'Name the unvalidated $1/LOGDIR problem: an empty value turns `rm -rf $LOGDIR/old*` into `rm -rf /old*`.', 'objective'),
            crit('quote', 'Unquoted expansions break on spaces/globs', 3, { any: [/quot/i, /spaces?/i, /word.?split/i, /glob/i] }, 'Name the quoting defect: `cd $LOGDIR`, `$f`, `$files` split on spaces.', 'objective'),
            crit('ls', 'Parsing `ls` output / `files=$(ls ...)` is fragile; use globs or find', 2, { any: [/\bls\b/i] , all: [/(pars|fragile|glob|find|split|loop)/i] }, 'Do not loop over `$(ls)`. Use `for f in ./*.log` or `find -print0`.', 'objective'),
            crit('cd', '`cd` without checking failure', 2, { any: [/\bcd\b/i], all: [/(fail|check|\|\||exit|abort)/i] }, 'Check `cd "$dir" || exit 1`, otherwise later commands run in the wrong place.', 'objective'),
            crit('pipe', 'The curl/grep pipeline result is ignored; no exit status or `pipefail`', 3, { any: [/pipefail/i, /exit (status|code)/i, /result (is )?ignored/i, /\bignor/i, /pipeline/i, /\$\?/] }, 'The health check result is discarded. Capture `$?` and exit non-zero, and note `pipefail`/`curl -f --max-time`.', 'objective'),
            crit('timeout', 'curl has no timeout / -f', 1, { any: [/max-time|timeout|-f\b|--fail/i] }, 'Add `--max-time` and `-f` so the check cannot hang or accept HTTP errors.', 'objective'),
            crit('rm', 'Destructive `rm -rf` with a glob and no preview', 2, { any: [/rm\s+-rf/i, /destructive/i, /preview/i, /dry/i, /echo/i] }, 'Preview with ls/echo, avoid -rf, and scope with `find -maxdepth 1 -name "old*" -type f`.', 'objective'),
          ],
          reference: { text: 'Defects: 1) $1 is not validated, so an empty LOGDIR turns rm -rf $LOGDIR/old* into rm -rf /old*, which is destructive. 2) Unquoted $LOGDIR, $f and $files break on spaces and globs (word splitting). 3) cd can fail and is not checked, so later commands run in the wrong directory. 4) files=$(ls *.log) parses ls output, which is fragile; use a glob or find. 5) rm -rf with a glob and no preview. 6) The curl and grep pipeline result is ignored: no exit status check, no pipefail, no curl timeout or -f. 7) It always prints done regardless of the result.' },
        },
        {
          id: 'fixed', label: 'Corrected script', input: 'code', lang: 'bash',
          criteria: [
            crit('validate', 'Validates the directory argument', 3, { any: [/-d\s+"?\$/, /\$\{1:\?/, /\$#\s*(-ne|-lt|-eq)/] }, 'Check `$#` and `[[ -d "$logdir" ]]`.', 'objective'),
            crit('quotes', 'Quotes expansions', 3, { any: [/"\$\{?(logdir|dir|1)\}?/i, /"\$f"/, /"\$file"/] , none: [/\bcd\s+\$[A-Za-z]/, /\brm\b[^\n]*\s\$[A-Za-z]/] }, 'Quote every expansion, including `cd "$logdir"`.', 'objective'),
            crit('cd', 'Checks cd and avoids `ls` parsing', 3, { any: [/cd\s+(--\s+)?"[^"]+"\s*(\|\||&&)/, /cd\s+[^\n]*\|\|\s*(exit|return)/, /if\s+!\s*cd/] }, 'Use `cd "$dir" || exit 1`, and loop with `for f in ./*.log`.', 'objective'),
            crit('glob', 'Loops over files with a glob or find', 2, { any: [/for\s+\w+\s+in\s+[^\n]*\*\.log/, /find\b[^\n]*-name/, /while\s+IFS=\s*read/] , none: [/for\s+\w+\s+in\s+\$\(ls/, /files=\$\(ls/] }, 'Use `for f in ./*.log` or find, not `$(ls)`.', 'objective'),
            crit('rm', 'Safer cleanup (find -maxdepth/-type f, or preview)', 2, { any: [/find\b[^\n]*(-maxdepth|-type\s+f)/, /ls\s+[^\n]*old/, /echo\s+rm/, /-i\b/] , none: [/rm\s+-rf\s+\$/] }, 'Prefer `find "$dir" -maxdepth 1 -type f -name "old*"` after a preview.', 'objective'),
            crit('health', 'Handles the health check result', 3, { any: [/--max-time|-m\s+\d/, /--fail|-f\b|-fsS/, /\bif\s+(!\s*)?curl/, /\$\?/] }, 'Use `curl -fsS --max-time 5` and test or exit on its result.', 'objective'),
            crit('noeval', 'No eval', 1, { none: [/\beval\b/] }, 'No eval.', 'style'),
          ],
          reference: {
            lang: 'bash',
            text: `#!/usr/bin/env bash
set -u
logdir=\${1:-}
if [[ $# -ne 1 || ! -d "$logdir" ]]; then
  echo "usage: $0 LOGDIR" >&2
  exit 2
fi
cd -- "$logdir" || exit 1

# preview first, then delete only plain files named old* in this directory
find . -maxdepth 1 -type f -name 'old*' -print
find . -maxdepth 1 -type f -name 'old*' -delete

for f in ./*.log; do
  [[ -e "$f" ]] || continue
  errors=$(grep -c ERROR -- "$f" || true)
  echo "$f has $errors errors"
done

if curl -fsS --max-time 5 http://localhost:8080/health | grep -q ok; then
  echo "health check passed"
else
  echo "health check FAILED" >&2
  exit 1
fi`,
          },
        },
      ],
      steps: 'Defects: (1) `$1` not validated, so `rm -rf $LOGDIR/old*` can become `rm -rf /old*`. (2) Unquoted `$LOGDIR`, `$f`, `$files`. (3) `cd` failure ignored. (4) `ls` output parsed. (5) `rm -rf` on a glob with no preview. (6) The health pipeline result is ignored and curl has no timeout/-f. (7) Always prints "done" regardless of the result.',
      evidence: 'Each defect is visible in one line of the script.',
      mistakes: 'Adding `set -e` as the only fix. Fixing quoting but not the unvalidated `rm -rf`.',
      interview: '"The biggest risk is rm -rf with an unvalidated variable. Then quoting, cd failure, ls parsing and an ignored health result."',
      related: ['bash.safety', 'bash.basics'],
    }),
    mcq({
      id: 'bash-7', module: M, level: 'advanced', topic: 'set -euo pipefail', title: 'What does set -euo pipefail NOT do?', multi: true,
      prompt: `Select **all** correct statements.`,
      hints: ['Think about `if`, `||` and `grep` exit codes.'],
      opts: [
        ['`pipefail` makes a pipeline return the status of the last failing command rather than only the last command.', true, 'Without it, `false | cat` returns 0.'],
        ['`set -e` is not triggered by a failing command used as an `if` condition or on the left of `||`.', true, 'Those contexts are exempt, so errors can still be missed.'],
        ['With `set -e`, `grep -c pattern file` with zero matches can terminate the script because grep returns 1.', true, 'No match is a non-zero status. Handle it with `|| true` or an `if`.'],
        ['It guarantees the script handles every error and prints a useful message.', false, 'It only changes when the shell exits. It prints nothing and does not replace explicit checks.'],
        ['`set -u` makes unset variables expand to the empty string safely.', false, 'The opposite: it turns expansion of an unset variable into an error.'],
      ],
      steps: '`-e` exit on error (with exemptions), `-u` unset is an error, `pipefail` propagates pipeline failure. None gives you messages, cleanup or policy.',
      evidence: 'Each option corresponds to documented shell behaviour.',
      mistakes: 'Treating strict mode as complete error handling.',
      interview: '"Strict mode is a safety net with caveats. I still check critical commands and write messages."',
      related: ['bash.safety'],
    }),
    order({
      id: 'bash-8', module: M, level: 'practical', topic: 'script design', title: 'Order the structure of a safe script',
      prompt: `Arrange these parts of a well-structured operational script in a sensible order (first at the top).`,
      items: [
        ['Shebang and strict-mode options (with the caveats in mind)', 'Sets interpreter and baseline behaviour.'],
        ['Define usage/log helper functions and constants', 'Needed before argument handling can report errors.'],
        ['Parse and validate arguments, then check files and prerequisites', 'Fail early before any side effect.'],
        ['Create temp resources and register a cleanup `trap`', 'Cleanup must be registered as soon as a resource exists.'],
        ['Do the work with quoted expansions and checked critical commands', 'The main logic with explicit error handling.'],
        ['Print a concise summary and exit with a documented code', 'Callers and monitoring rely on the status.'],
      ],
      steps: 'Interpreter → helpers → validate → resources+trap → work → summary/exit code.',
      evidence: 'Failing early avoids side effects. Trap placement avoids leaks.',
      mistakes: 'Creating temp files before registering the trap. Doing work before validating input.',
      interview: '"Validate first, register cleanup right after creating a resource, and exit with a documented code."',
      related: ['bash.safety'],
    }),
  ],
};
