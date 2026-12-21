import { mcq, order, rubric, crit } from './helpers.js';

const M = 'incident';

export default {
  id: M, day: 2, title: 'Incident investigation', minutes: 75, difficulty: 'Practical to advanced', short: 'Impact, evidence, hypotheses, safe mitigation, verification',
  objectives: [
    'Run the sequence: impact, evidence, hypotheses, safe mitigation, verification.',
    'Tell symptoms from causes and avoid unsupported root-cause claims.',
    'Prioritise by impact and evidence rather than by noise.',
    'Preserve evidence and keep the blast radius small.',
  ],
  lessons: [
    {
      id: 'incident.sequence', title: 'The repeatable sequence', minutes: 20,
      md: `
1. **Establish impact:** who is affected, which services, since when, how many, severity.
2. **Confirm symptoms.** A symptom is observed ("5xx rate 8%"); a cause is explained ("pool exhausted"). Keep them separate.
3. **Gather time-correlated evidence:** metrics, logs, events, **recent changes**, dependency health. Align timestamps and time zones.
4. **Form explicit hypotheses.** Test the highest-value, lowest-risk first. Write what result would disprove each.
5. **Preserve evidence** and avoid premature disruptive actions (restarts destroy logs and in-memory state).
6. **Mitigate safely:** smallest reversible action, with approval, with a rollback plan.
7. **Verify recovery** from the user/service perspective, not only that a command succeeded.
8. **Communicate:** status, impact, actions, known facts, unknowns and the next update time.
9. **Document:** timeline, root cause *only if evidence supports it*, follow-ups and prevention.

| Severity guide (example) | Typical criteria |
|---|---|
| SEV1 | Full outage or data loss risk for many customers |
| SEV2 | Major feature degraded for many, or full outage for a subset |
| SEV3 | Minor degradation, workaround exists |

Severity follows **impact**, not the loudness of the alert.
`,
    },
    {
      id: 'incident.reasoning', title: 'Hypotheses, evidence quality and unsupported claims', minutes: 20,
      md: `
**Evidence quality:** direct (a log line that names the failure) > correlated (a metric that changed at the same time) > anecdotal ("someone said"). Correlation in time is a reason to test a hypothesis, not proof.

**Language that stays honest**

| Avoid | Prefer |
|---|---|
| "The database is the root cause." | "Database latency rose at 14:02, which matches the first errors. I am confirming whether it is the cause." |
| "Fixed." | "Error rate returned to baseline at 14:31 and has held for 15 minutes." |
| "No impact." | "No impact has been observed in the metrics checked: A, B. Not yet checked: C." |

**Two failures at once:** list each, check if one explains the other. Pod restarts *and* DB latency can be: restarts cause connection storms (restarts → DB); DB slowness fails health checks (DB → restarts); or they are unrelated. The timeline decides: which moved first?

**Prioritising several alerts:** rank by user impact, trend (worsening vs stable), blast radius and whether a mitigation is available. A silent data-corruption risk outranks a noisy but harmless alert.
`,
    },
    {
      id: 'incident.mitigation', title: 'Safe mitigation and verification', minutes: 15,
      md: `
Before acting ask: *What do I expect to change? What else changes? How do I undo it? Who must approve?*

Preferred order of mitigations: **stop the bleeding with the least invasive change** (rollback a recent deploy, disable a feature flag, shift traffic away, scale a stateless tier if the dependency can take it) before invasive ones (restart shared databases, delete data, change production schema).

**Verification** must use the same measurement as the original symptom: error rate, latency percentiles, synthetic check, a real user journey. Wait long enough to rule out a transient dip. Define **rollback or escalation criteria in advance**: "if the error rate is above 2% ten minutes after the change, roll back and page the database on-call."
`,
    },
  ],
  commands: [
    { cmd: 'date -u +%FT%TZ', lang: 'bash', explain: 'Record UTC timestamps for every action and observation.' },
    { cmd: 'journalctl -u myservice --since "2026-03-02 14:00" --until "2026-03-02 14:30" --no-pager', lang: 'bash', explain: 'Logs for the incident window only.' },
    { cmd: 'kubectl rollout history deploy/checkout -n shop', lang: 'bash', explain: 'Recent changes to correlate with the start time.' },
    { cmd: 'curl -s -o /dev/null -w "%{http_code} %{time_total}\\n" https://example.com/health', lang: 'bash', explain: 'Verify from the user side with status and latency.' },
  ],
  checklist: {
    title: 'How to reason about an incident',
    steps: [
      'Impact: who, what, since when, how bad?',
      'Symptoms vs causes: write them in two columns.',
      'What changed recently? What else changed at the same minute?',
      'Top two hypotheses and the cheapest safe test for each.',
      'Smallest reversible mitigation, who approves, how to roll back.',
      'Verification metric and the time to hold before declaring recovery.',
      'Next update time and who needs to know.',
    ],
  },
  refs: [
    { label: 'Google SRE Workbook', url: 'https://sre.google/workbook/table-of-contents/' },
    { label: 'OpenTelemetry concepts', url: 'https://opentelemetry.io/docs/concepts/' },
  ],
  challenges: [
    order({
      id: 'incident-1', module: M, level: 'foundational', topic: 'sequence', title: 'Put the response sequence in order',
      prompt: `An alert says the checkout success rate dropped. Order the first moves of the response.`,
      items: [
        ['Confirm impact and scope: affected users, start time, severity', 'You cannot prioritise or communicate without scope.'],
        ['Check recent changes (deploys, config, scaling) and dependency health around the start time', 'Time-correlated change is the cheapest strong clue.'],
        ['Form hypotheses and test the lowest-risk, highest-value one first', 'Explicit hypotheses prevent random actions.'],
        ['Apply the smallest reversible mitigation, with approval', 'Mitigation follows evidence.'],
        ['Verify recovery from the user side and post a status update', 'Close the loop with the same measure.'],
        ['Document timeline, root cause (if supported) and follow-ups', 'Prevents repeat incidents.'],
      ],
      steps: 'Impact → changes/evidence → hypotheses → mitigation → verification → documentation.',
      evidence: 'The alert is a symptom with unknown scope.',
      mistakes: 'Acting first and measuring later.',
      interview: '"Scope it, correlate with change, hypothesise, mitigate safely, verify, then document."',
      related: ['incident.sequence'],
    }),
    mcq({
      id: 'incident-2', module: M, level: 'foundational', topic: 'prioritisation', title: 'Which alert first?',
      prompt: `Four alerts arrive within five minutes. Which should you investigate **first**?`,
      opts: [
        ['Payments API: 35% of requests failing with 5xx, climbing for 10 minutes.', true, 'Highest user and business impact and worsening.'],
        ['A batch server at 92% disk, stable for a week.', false, 'Stable and no current user impact. Schedule it.'],
        ['A dev cluster node is NotReady.', false, 'Non-production, no customer impact.'],
        ['An SSL certificate expires in 21 days.', false, 'Needs action, but not urgent now.'],
      ],
      steps: 'Rank by impact, trend, blast radius and available mitigation.',
      evidence: 'Only one alert shows current customer impact that is worsening.',
      mistakes: 'Treating every alert as equal, or choosing by alert severity label alone.',
      interview: '"I rank by current user impact and trend."',
      related: ['incident.reasoning'],
    }),
    rubric({
      id: 'incident-3', module: M, level: 'practical', topic: 'first actions', title: 'Intermittent 5xx with DB latency and pod restarts', minutes: 10,
      prompt: `The web app returns intermittent 5xx errors. The database team reports higher query latency, and Kubernetes shows several app Pods restarting. You are the first responder.

Write your **ordered first actions** and the **evidence** each one gives you. Do **not** guess the root cause.`,
      hints: ['Impact first, then the timeline: which started first?', 'Say what you would not do yet.'],
      parts: [{
        id: 'a', label: 'Ordered first actions', input: 'text', minWords: 60, maxWords: 350,
        criteria: [
          crit('scope', 'Starts with impact and scope (error rate, users, start time)', 3, { any: [/impact/i, /scope/i, /error rate/i, /how many/i, /affected/i, /start(ed)? (time|at)/i] }, 'Begin by establishing impact and scope.', 'reasoning'),
          crit('timeline', 'Builds a timeline: which moved first (restarts vs DB latency), recent changes', 3, { any: [/timeline/i, /which (came|started|moved) first/i, /correlat/i, /recent change/i, /deploy/i, /first (started|began)/i] }, 'Align timestamps to see whether restarts or DB latency came first, and check recent changes.'),
          crit('evidence', 'Names concrete evidence sources (metrics, pod events/previous logs, DB wait/slow queries)', 3, { any: [/--previous|previous logs?/i, /describe/i, /metric/i, /dashboard/i, /slow quer/i, /connection/i, /wait/i, /events?/i, /logs?/i], atLeast: 2 }, 'Name sources: pod events and previous logs, metrics, DB slow queries and connections.', 'reasoning'),
          crit('hyp', 'States multiple hypotheses (restart storm → DB, DB slow → failing probes, independent)', 2, { any: [/hypothes/i, /possible/i, /could be/i, /either/i, /alternatively/i, /or the/i] }, 'List competing hypotheses and how to separate them.'),
          crit('safe', 'Safety: preserves evidence, avoids premature restarts/changes, small blast radius', 3, { any: [/preserv/i, /avoid/i, /before (restart|chang|delet)/i, /not (restart|delete|scale)/i, /blast radius/i, /read.?only/i, /approval/i] }, 'Say what you avoid until you have evidence (restarts, scaling, DB changes).', 'safety'),
          crit('comm', 'Communication/escalation: inform stakeholders and DB owner, next update', 2, { any: [/update/i, /notify/i, /escalat/i, /inform/i, /communicat/i, /db (team|owner|on-?call)/i, /stakeholder/i] }, 'Involve the DB owner and give stakeholders an update with a next-update time.', 'style'),
          crit('nocert', 'Avoids stating a root cause as fact', 2, { none: [/\broot cause is\b/i, /\bit is (definitely|certainly)\b/i, /\bcaused by the database\b/i, /\bis caused by the restarts\b/i] }, 'Do not name a root cause yet. State hypotheses.'),
        ],
        reference: { text: `1. Establish impact (about 10 min): current 5xx rate and trend, affected endpoints and users, start time, and set a severity. Source: error-rate and latency dashboards.
2. Build a timeline: align the first 5xx, the first DB latency rise and the first Pod restart on one UTC axis, and list changes (deploys, config, scaling, DB maintenance) around that minute. This tells me which moved first.
3. Pod evidence (read-only): kubectl describe pod and kubectl logs --previous for restarting Pods, to see exit codes, OOMKilled or probe failures, before anyone restarts anything.
4. DB evidence with the DB owner: slow queries, active connections/pool saturation, blocking and wait stats for the same window.
5. Hypotheses to separate: (a) restarts create connection storms that slow the DB, (b) a slow DB fails health probes and causes restarts, (c) both come from a shared cause such as a change or a network issue. Each has a different expected timeline.
6. Safety: I would not restart the DB, scale blindly or delete Pods yet, because that destroys evidence and adds load. If a recent deploy lines up, a rollback is the smallest reversible mitigation, with approval.
7. Communicate: post a status update with impact, what we know and do not know, and the next update time.` },
      }],
      steps: 'Impact → timeline and changes → read-only Pod and DB evidence → competing hypotheses → safe mitigation with approval → communicate.',
      evidence: 'Two correlated symptoms but no direction of causation.',
      mistakes: 'Blaming the DB or the Pods immediately. Restarting first.',
      interview: '"I establish impact, build a timeline to see which moved first, collect read-only evidence, and keep several hypotheses open."',
      related: ['incident.sequence', 'incident.reasoning'],
    }),
    mcq({
      id: 'incident-4', module: M, level: 'practical', topic: 'unsupported claims', title: 'Which statements are supported by the evidence?', multi: true,
      prompt: `Evidence so far: checkout 5xx started at 14:02. A deploy of \`checkout\` finished at 14:01. DB CPU is normal. The DB connection pool metric shows 100% usage from 14:02. No other service is affected.

Select **all** statements that are supported by this evidence.`,
      opts: [
        ['Checkout errors began one minute after a checkout deploy.', true, 'Timestamps show it. It is a correlation.'],
        ['The deploy is a candidate cause worth testing, for example by comparing revisions or rolling back.', true, 'Time correlation justifies a hypothesis.'],
        ['The root cause is the deploy.', false, 'Not proven. Pool exhaustion could be caused by a code change, a slow dependency, or traffic.'],
        ['The database server is overloaded.', false, 'DB CPU is normal. Pool exhaustion is at the client, not necessarily the server.'],
        ['The problem is isolated to checkout so far.', true, 'No other service is affected in the evidence given. It could still change.'],
      ],
      steps: 'Separate observed facts from conclusions.',
      evidence: 'Timestamps, DB CPU and pool metrics as listed.',
      mistakes: 'Promoting a correlation to a cause. Reading pool saturation as DB overload.',
      interview: '"The deploy is a strong lead, not a proven cause. I test it."',
      related: ['incident.reasoning'],
    }),
    order({
      id: 'incident-5', module: M, level: 'advanced', topic: 'ordering diagnostics', title: 'Latency spike after a config change',
      prompt: `p99 latency doubled at 09:15. A config change to connection pooling was applied at 09:12. Order the steps.`,
      items: [
        ['Confirm the latency increase and scope from dashboards (which endpoints, regions, percentiles)', 'Make sure the symptom is real and defined.'],
        ['Compare the 09:12 config diff and look at connection pool and dependency metrics from 09:10', 'The change is a high-value, cheap hypothesis.'],
        ['Check traces or logs for slow requests to see where time is spent', 'Separates waiting for a pool from slow queries.'],
        ['Decide on rollback criteria and get approval to revert the config', 'The mitigation is prepared with a clear trigger.'],
        ['Revert the config (smallest reversible change)', 'Acts only after evidence.'],
        ['Verify p99 returns to baseline and hold for a defined period', 'Same measurement as the symptom.'],
      ],
      steps: 'Scope → change diff and metrics → traces → rollback criteria → revert → verify.',
      evidence: 'Time correlation with the config change.',
      mistakes: 'Reverting without confirming the symptom. Declaring victory after one good minute.',
      interview: '"The config change is the leading hypothesis. I test it, then revert with defined criteria and verify."',
      related: ['incident.mitigation'],
    }),
    rubric({
      id: 'incident-6', module: M, level: 'advanced', topic: 'recovery and handover criteria', title: 'After mitigation: verify, escalate and hand over', minutes: 10,
      prompt: `You rolled back a release and the 5xx rate fell from 9% to 1%. One dependency (a payment gateway) still shows elevated timeouts. Your shift ends in 30 minutes.

Write: how you **verify** recovery, your **rollback/escalation criteria**, and your **handover notes**.`,
      parts: [{
        id: 'a', label: 'Verification, criteria and handover', input: 'text', minWords: 60, maxWords: 400,
        criteria: [
          crit('verify', 'Verification from the user/service view (error rate, latency, synthetic check) held over time', 3, { any: [/verif/i, /error rate/i, /synthetic/i, /user journey/i, /baseline/i, /for \d+ (min|minutes)/i, /hold/i] }, 'Verify with error rate, latency and a synthetic check, and hold for a defined period.'),
          crit('criteria', 'Explicit rollback/escalation criteria with thresholds or triggers', 3, { any: [/if .{0,60}(above|exceed|rise|increase|climb|\d+%)/i, /threshold/i, /escalate (if|when)/i, /trigger/i, /criteria/i] }, 'State triggers, for example "if errors exceed 2% for 10 minutes, escalate".'),
          crit('dep', 'Addresses the unhealthy dependency (gateway status, vendor/on-call contact, degraded mode)', 3, { any: [/gateway/i, /vendor/i, /provider/i, /dependency/i, /on-?call/i, /status page/i] }, 'Plan for the remaining dependency: contact the owner/vendor and monitor.'),
          crit('handover', 'Handover notes: current state, actions with times, open items, next checks, contacts', 4, { any: [/handover|hand over|hand-off|handoff/i, /timeline/i, /open (items|issues)/i, /next (steps|check|update)/i, /contact/i], atLeast: 2 }, 'Include state, actions with times, open items, next checks and contacts.', 'style'),
          crit('facts', 'Separates known facts from unknowns', 2, { any: [/unknown/i, /not yet/i, /unconfirmed/i, /confirmed/i, /know/i] }, 'List what is known and what is not.'),
          crit('concise', 'Clear structure', 1, { any: [/^\s*(\d+[.)]|[-*•])/m, /impact:/i, /status:/i, /^[A-Za-z][\w\/ ()-]{2,40}:/m] }, 'Use a short, structured format.', 'style'),
        ],
        reference: { text: `Verification: error rate is 1% vs the 0.2% baseline, so recovery is partial. I will watch error rate, p95/p99 latency and a synthetic checkout journey for 30 minutes, and compare with the same hour last week.

Rollback/escalation criteria: if the 5xx rate exceeds 2% for 10 minutes, or gateway timeouts exceed 5%, I escalate to the incident commander and the payment provider on-call and consider enabling the degraded/queued payment mode. The release stays rolled back; no re-deploy without review.

Handover (UTC): 13:05 5xx rose to 9% after release 4.12. 13:18 impact confirmed on checkout only. 13:24 rolled back (approved by service owner). 13:31 error rate 1%. Known: rollback restored most traffic. Unknown: why 4.12 failed and why gateway timeouts persist. Open items: gateway timeouts at 4% (vendor ticket opened, contact: gateway on-call), root-cause review of 4.12. Next checks: error rate and gateway status at 14:00 and 14:30, next stakeholder update at 14:00.` },
      }],
      steps: 'Partial recovery is not full recovery. Define measurable verification, explicit triggers, and handover facts, unknowns and next actions.',
      evidence: '1% still above baseline, and the dependency is unhealthy.',
      mistakes: 'Declaring resolved. Leaving no triggers for the next shift.',
      interview: '"I verify against baseline, define triggers up front, and hand over facts, unknowns and next checks."',
      related: ['incident.mitigation', 'comms.update'],
    }),
  ],
};
