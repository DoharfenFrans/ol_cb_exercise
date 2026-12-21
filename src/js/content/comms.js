import { mcq, rubric, crit } from './helpers.js';

const M = 'comms';

export default {
  id: M, day: 2, title: 'Written communication', minutes: 45, difficulty: 'Practical', short: 'Concise, evidence-based incident updates and handovers',
  objectives: [
    'Write status updates with Impact, Evidence, Actions taken, Current status and Next step / next update.',
    'Adapt wording for technical and non-technical stakeholders.',
    'State unknowns and avoid unsupported root-cause claims.',
    'Write a technical handover another engineer can act on.',
  ],
  lessons: [
    {
      id: 'comms.update', title: 'The five-part status update', minutes: 15,
      md: `
| Part | Content |
|---|---|
| **Impact** | Who/what is affected, how bad, since when (UTC) |
| **Evidence** | Facts you observed (numbers, timestamps), with unknowns marked |
| **Actions taken** | What has been done, by whom, at what time |
| **Current status** | Investigating / mitigated / monitoring / resolved |
| **Next step / next update** | The next action and **a specific time** for the next update |

**Example (non-technical audience)**

> **Impact:** Since 14:02 UTC about 8% of customers see errors when paying. Browsing is unaffected.
> **Evidence:** The error rate rose right after the 14:01 release. The database is healthy. We do not yet know the cause.
> **Actions taken:** The release was paused at 14:10 and the team is comparing it with the previous version.
> **Current status:** Investigating. Impact is stable, not growing.
> **Next step:** Roll back if the comparison confirms the release. **Next update at 14:45 UTC.**

Rules: lead with impact, use numbers and UTC times, mark *confirmed / suspected / unknown*, keep it short, avoid jargon for business readers, and **never** state a root cause you have not confirmed.
`,
    },
    {
      id: 'comms.audience', title: 'Technical vs non-technical audience, and handover', minutes: 15,
      md: `
**Non-technical:** what customers experience, how many, what is being done, when you will update. No pod names, no stack traces.

**Technical:** include service names, versions, error signatures, links to dashboards, the exact commands or queries run, and hypotheses with the evidence for and against.

**Handover notes** (to the next engineer) include: current state, timeline of actions with times, what was ruled out, hypotheses ranked, open risks, rollback instructions, links, who is engaged, **and the next scheduled check**. They must be readable cold.

**Wording to avoid:** "should be fine", "probably nothing", "fixed" (without verification), blame, speculation presented as fact.
`,
    },
  ],
  commands: [
    { cmd: 'date -u "+%Y-%m-%d %H:%M UTC"', lang: 'bash', explain: 'Use UTC timestamps in updates so everyone reads the same time.' },
  ],
  checklist: {
    title: 'How to reason about a written update',
    steps: [
      'Who reads this and what do they need to decide?',
      'Lead with impact in plain words and numbers.',
      'Which statements are confirmed, suspected or unknown? Mark them.',
      'List actions with times and owners.',
      'State a specific next update time.',
    ],
  },
  refs: [{ label: 'Google SRE Workbook', url: 'https://sre.google/workbook/table-of-contents/' }],
  challenges: [
    mcq({
      id: 'comms-1', module: M, level: 'foundational', topic: 'wording', title: 'Choose the best opening line',
      prompt: `Checkout errors affect about 8% of customers since 14:02 UTC. A release at 14:01 is suspected, but not confirmed. Which is the best opening line of the first update?`,
      opts: [
        ['"Since 14:02 UTC about 8% of customers see errors when paying; browsing is unaffected. We are investigating."', true, 'States impact, scope and time, and does not guess the cause.'],
        ['"The 14:01 release broke checkout and we are fixing it."', false, 'States a cause as fact.'],
        ['"We are aware of some issues."', false, 'Vague: no impact, scope or time.'],
        ['"Pod checkout-7d9f is in CrashLoopBackOff on node-3."', false, 'Too technical for the stakeholder and says nothing about impact.'],
      ],
      steps: 'Impact first, with numbers and UTC time. Mark the cause unknown.',
      evidence: 'The release is suspected only.',
      mistakes: 'Opening with a cause or with jargon.',
      interview: '"Lead with who is affected, how much and since when."',
      related: ['comms.update'],
    }),
    rubric({
      id: 'comms-2', module: M, level: 'practical', topic: 'stakeholder update', title: 'Write a stakeholder update', minutes: 10,
      prompt: `Situation (UTC): 14:02 error rate on payments rose to 8%, about 1 in 12 payment attempts fail; browsing and login are fine. A release finished at 14:01. DB metrics are normal. At 14:10 you paused further rollouts. You have not confirmed the cause. Mitigation under consideration: roll back the release (needs approval). It is now 14:20.

Write the update for **business stakeholders** using Impact / Evidence / Actions taken / Current status / Next step and next update time.`,
      hints: ['Use the five headings.', 'Give a specific time for the next update.'],
      parts: [{
        id: 'a', label: 'Stakeholder update', input: 'text', minWords: 50, maxWords: 300,
        criteria: [
          crit('impact', 'Impact: who, how much, since when', 3, { all: [/impact/i, /(8\s*%|1 in 12|one in twelve)/i, /14:02/] }, 'State impact with the number and start time (8%, 14:02 UTC).', 'reasoning'),
          crit('evidence', 'Evidence stated as facts and unknowns (cause not confirmed)', 3, { any: [/evidence/i, /(not (yet )?(confirmed|known)|unknown|do not (yet )?know|suspect|under investigation)/i], all: [/(not (yet )?(confirmed|known)|unknown|do not (yet )?know|suspect|investigat)/i] }, 'Distinguish what you know from what you do not (cause not yet confirmed).'),
          crit('actions', 'Actions taken with times (rollout paused 14:10)', 2, { all: [/(action|done|taken|paused)/i, /14:10/] }, 'List actions with time: rollouts paused at 14:10.'),
          crit('status', 'Current status named', 2, { any: [/status/i, /investigating/i, /monitoring/i, /mitigat/i] }, 'Name the current status.'),
          crit('next', 'Next step and a specific next update time', 3, { all: [/next/i], any: [/\b(1[4-9]|2[0-3]):[0-5]\d/i] }, 'Give a clock time for the next update, for example 14:45 UTC.', 'style'),
          crit('nocause', 'Does not claim the release as the proven cause', 2, { none: [/(release|deploy)[^.]{0,30}(caused|broke|is the (root )?cause)/i, /root cause is(?! not| unknown| still| unconfirmed)/i] }, 'Do not state the release as proven cause.'),
          crit('plain', 'Plain language (avoids heavy jargon like pod names or stack traces)', 1, { none: [/crashloop/i, /kubectl/i, /stack ?trace/i, /\bOOM/i] }, 'Keep jargon out of the business update.', 'style'),
        ],
        reference: { text: `Impact: Since 14:02 UTC about 8% of payment attempts (roughly 1 in 12) fail. Browsing and login are not affected.
Evidence: The failures started one minute after a release at 14:01. Database metrics are normal. We have not confirmed the cause yet.
Actions taken: At 14:10 we paused further rollouts. The team is comparing the release against the previous version.
Current status: Investigating. Impact is stable and not growing.
Next step: If the comparison confirms the release, we will ask for approval to roll it back. Next update at 14:45 UTC, or sooner if anything changes.` },
      }],
      steps: 'Five headings, numbers, UTC times, unknowns marked, next update time.',
      evidence: 'The cause is unconfirmed, so the text must say so.',
      mistakes: 'Saying "the release broke payments". No next update time.',
      interview: '"Impact, evidence, actions, status, next update, with unknowns marked."',
      related: ['comms.update'],
    }),
    rubric({
      id: 'comms-3', module: M, level: 'advanced', topic: 'technical handover', title: 'Write a technical handover', minutes: 12,
      prompt: `Write handover notes for the next on-call engineer. Facts (UTC):
- 13:05 \`checkout\` 5xx rose to 9% after release 4.12 (13:01).
- 13:24 rolled back to 4.11 (approved by the service owner). 13:31 error rate 1%.
- Gateway timeouts remain at 4%; the payment provider ticket #4821 is open.
- Old logs of the 4.12 Pods were saved to the incident folder. Root cause not known.
- Dashboard: "Checkout overview".

Your handover must be usable cold.`,
      parts: [{
        id: 'a', label: 'Handover notes', input: 'text', minWords: 60, maxWords: 350,
        criteria: [
          crit('state', 'Current state and impact', 2, { any: [/current (state|status)/i, /status/i, /1\s*%/, /4\s*%/] }, 'Open with the current state and numbers.'),
          crit('timeline', 'Timeline with times', 3, { all: [/13:05/, /13:24/], any: [/13:31/, /13:01/] }, 'Include the timeline with timestamps.'),
          crit('unknown', 'Known vs unknown, root cause not claimed', 3, { any: [/unknown|not (yet )?(known|confirmed)|unconfirmed|open question/i], none: [/root cause is(?! not| unknown| still| unconfirmed)/i, /\bcaused by 4\.12\b/i] }, 'State that the root cause is not known.'),
          crit('open', 'Open items and next checks with times', 3, { any: [/open (item|issue|risk)/i, /next (check|step|update)/i, /to ?do/i, /watch/i], all: [/\b\d{1,2}:\d{2}\b/] }, 'List open items and next checks with times.'),
          crit('refs', 'Links/artifacts and contacts (ticket, dashboard, saved logs)', 3, { all: [/4821/], any: [/dashboard/i, /incident folder/i, /logs?/i, /contact/i] }, 'Reference ticket #4821, the dashboard and the saved logs.', 'style'),
          crit('rollback', 'Rollback/escalation triggers and safety (do not redeploy 4.12)', 2, { any: [/escalat/i, /if .{0,50}(exceed|above|rise|\d+\s*%)/i, /do not (re-?)?deploy/i, /roll ?back/i] }, 'Add escalation triggers and a "do not redeploy 4.12" instruction.', 'safety'),
        ],
        reference: { text: `STATE (as of 13:45 UTC): checkout recovered from 9% to 1% 5xx; gateway timeouts still 4%. Release 4.11 is live; 4.12 rolled back.
TIMELINE: 13:01 release 4.12. 13:05 5xx 9%. 13:24 rollback to 4.11 (approved by service owner). 13:31 5xx 1%.
KNOWN: rollback restored most traffic. UNKNOWN: why 4.12 failed; why gateway timeouts persist. Root cause is not established.
OPEN: provider ticket #4821 open (gateway timeouts). 4.12 Pod logs saved in the incident folder for the review.
NEXT CHECKS: 14:00 and 14:30 UTC, error rate and gateway timeouts on the "Checkout overview" dashboard.
ESCALATE: if 5xx exceeds 2% for 10 minutes or gateway timeouts exceed 5%, page the incident commander and the provider on-call. Do not redeploy 4.12 without review.` },
      }],
      steps: 'State, timeline, known/unknown, open items with times, artifacts, triggers.',
      evidence: 'The notes must be readable without asking anyone.',
      mistakes: 'Narrative text with no times. No triggers.',
      interview: '"State, timeline, unknowns, open items, links, triggers."',
      related: ['comms.audience'],
    }),
    mcq({
      id: 'comms-4', module: M, level: 'advanced', topic: 'unsupported claims', title: 'Edit the update', multi: true,
      prompt: `A draft update says: "The database caused the outage and it is now fixed. No customers were affected." Evidence: DB latency rose at the same time as the errors; error rate is back at 1% (baseline 0.2%) for 5 minutes; 3% of requests failed during the incident. Select **all** problems with the draft.`,
      opts: [
        ['"The database caused the outage" states a correlation as a confirmed cause.', true, 'The evidence is time correlation only.'],
        ['"Now fixed" is premature: the error rate is still above the baseline and was held for only 5 minutes.', true, 'Verification is partial.'],
        ['"No customers were affected" contradicts the 3% failure rate.', true, 'It understates impact.'],
        ['The draft is too long.', false, 'Length is not the problem. Accuracy is.'],
        ['The draft should include the exact SQL queries for business readers.', false, 'Not useful for that audience.'],
      ],
      steps: 'Check each claim against evidence.',
      evidence: '3% failures, 1% vs 0.2% baseline, 5 minutes of hold.',
      mistakes: 'Optimistic wording and certainty.',
      interview: '"Every claim must trace to evidence. I say recovering, not fixed, until verified."',
      related: ['comms.update'],
    }),
  ],
};
