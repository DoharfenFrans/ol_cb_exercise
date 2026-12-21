import { h } from '../util.js';
import { REFERENCE_LINKS, MODULES } from '../content/index.js';
import { codeBlock } from '../md.js';
import { pageHeader, ext, link } from '../ui/common.js';
import { SCHEMA_TEXT } from '../content/sql.js';

const SHEETS = [
  { title: 'Linux triage one-liners', lang: 'bash', text: `uptime; nproc                 # load vs cores
free -m; vmstat 1 5           # memory, swap (si/so), cpu split
df -h; df -i                  # capacity and inodes
ps -eo pid,stat,%cpu,%mem,rss,cmd --sort=-%cpu | head
ss -ltnp                      # who listens where
systemctl status NAME --no-pager; journalctl -u NAME --since "30 min ago" --no-pager
dig +short NAME; curl -sv --max-time 5 URL -o /dev/null
dmesg -T | grep -i -E "oom|error" | tail` },
  { title: 'Bash skeleton', lang: 'bash', text: `#!/usr/bin/env bash
set -u                                  # add -e / pipefail knowing the caveats
usage() { echo "usage: $0 ARG" >&2; }
[[ $# -eq 1 ]] || { usage; exit 2; }
tmp=$(mktemp) && trap 'rm -f -- "$tmp"' EXIT
file=$1
[[ -r "$file" ]] || { echo "cannot read $file" >&2; exit 3; }
count=$(grep -c -- 'ERROR' "$file" || true)
echo "$count"` },
  { title: 'T-SQL cheat sheet', lang: 'sql', text: `-- generic vs T-SQL:   LIMIT 5  ->  TOP (5)      NOW() -> GETDATE()      IFNULL -> ISNULL / COALESCE
SELECT TOP (5) * FROM Incidents ORDER BY CreatedAt DESC;
SELECT c.Region, COUNT(DISTINCT c.CustomerID) FROM Customers c JOIN Orders o ON o.CustomerID = c.CustomerID GROUP BY c.Region;
-- LEFT JOIN + filter in ON keeps unmatched rows
BEGIN TRY BEGIN TRAN; /* change */ COMMIT TRAN; END TRY
BEGIN CATCH IF @@TRANCOUNT > 0 ROLLBACK TRAN; THROW; END CATCH;
-- GO is a client batch separator (SSMS/sqlcmd), not T-SQL
SELECT blocking_session_id, session_id, wait_type FROM sys.dm_exec_requests WHERE blocking_session_id <> 0;` },
  { title: 'kubectl triage', lang: 'bash', text: `kubectl get deploy,rs,pods -n NS -o wide
kubectl describe pod POD -n NS               # State, Last State, Events
kubectl logs POD -n NS [-c C] [--previous]
kubectl get events -n NS --sort-by=.lastTimestamp
kubectl get svc,endpoints -n NS; kubectl get pods -n NS --show-labels
kubectl rollout status|history deploy/NAME -n NS
kubectl top pod -n NS; kubectl describe resourcequota -n NS
# mutate only after evidence + approval:  kubectl rollout undo deploy/NAME -n NS` },
  { title: 'Status update template', lang: 'text', text: `Impact:          who/what, how much, since when (UTC)
Evidence:        facts observed; unknowns stated; no unproven root cause
Actions taken:   what, by whom, at what time
Current status:  investigating | mitigated | monitoring | resolved
Next step:       next action + next update time (UTC)` },
];

export function referenceView() {
  const root = h('div', {});
  root.appendChild(pageHeader('Reference Library', 'Official documentation (opens in a new tab) and offline quick-reference sheets.'));
  root.appendChild(h('div', { class: 'notice' }, h('strong', {}, 'Looking for a command or option? '), link('#/commands', 'Open the Command Dictionary', 'btn tiny'), ' (searchable, with every option explained).'));
  root.appendChild(h('div', { class: 'grid2' }, REFERENCE_LINKS.map((g) => h('section', { class: 'card' }, h('h2', {}, g.group), h('ul', {}, g.links.map((l) => h('li', {}, ext(l.url, l.label))))))));
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Quick reference sheets'), h('p', { class: 'muted small' }, 'These work offline. Commands are examples; this app never executes them.'),
    SHEETS.map((s) => h('div', {}, h('h3', {}, s.title), h('div', { html: codeBlock(s.text, s.lang) })))));
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Fictional SQL schema'), h('div', { html: codeBlock(SCHEMA_TEXT, 'sql') })));
  root.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Per-module links'), h('ul', {}, MODULES.map((m) => h('li', {}, h('strong', {}, m.title), ': ', m.refs.map((r, i) => [i ? ' · ' : '', ext(r.url, r.label)]))))));
  return root;
}
