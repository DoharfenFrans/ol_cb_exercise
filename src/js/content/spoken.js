import { spoken } from './helpers.js';

const M = 'spoken';

function sp(id, level, title, prompt, model, hints) {
  return spoken({
    id, module: M, level, topic: 'Explain a solution', title, prompt, hints: hints || ['Start with the problem, then the steps, then the trade-off.'],
    steps: 'Say the problem in one sentence, give the steps in order, state one trade-off or risk, and finish with how you verify.',
    evidence: 'Your transcript is checked for length. The five self-review criteria are scored by you, honestly.',
    mistakes: 'Reading code line by line; skipping the problem statement; no trade-off; going over 60 seconds.',
    interview: 'Aim for 80 to 150 spoken words: about 30 to 60 seconds at a normal pace.',
    related: ['spoken.method'], minutes: 5, modelAnswer: model,
  });
}

export default {
  id: M, day: 2, title: 'Spoken explanation', minutes: 30, difficulty: 'Practical', short: '30 to 60 second technical explanations with a self-review rubric',
  objectives: [
    'Explain a technical solution in 30 to 60 seconds with a clear structure.',
    'State the problem, the sequence, the reasoning and the trade-offs.',
    'Practise with a typed transcript and a self-review rubric (no audio is recorded or uploaded).',
  ],
  lessons: [
    {
      id: 'spoken.method', title: 'A 45-second structure', minutes: 10,
      md: `
**Problem → Approach → Steps → Trade-off → Verify**

1. *Problem* (5 s): "The task was to count ERROR lines safely in a log with spaces in its name."
2. *Approach* (10 s): "I used grep -c with a quoted filename and validated the input first."
3. *Steps* (15 s): "I check the argument count, then readability, then count, and handle grep returning 1 when nothing matches."
4. *Trade-off* (10 s): "grep counts lines, not matches; for per-field accuracy I would use awk."
5. *Verify* (5 s): "I tested an empty file, no matches and a name with spaces."

At normal speaking pace 30 to 60 seconds is roughly **80 to 150 words**. Say short sentences. Name the order words: first, then, finally. Do not read code aloud symbol by symbol.

This app does **not** score speech or record audio. It checks that your transcript has enough content and lets you self-review against five criteria. The real assessment evaluates actual spoken delivery, so practise out loud with a timer too.
`,
    },
  ],
  commands: [],
  checklist: {
    title: 'Self-review rubric (5 criteria)',
    steps: ['Clear problem statement.', 'Logical sequence.', 'Correct technical reasoning.', 'Explanation of trade-offs.', 'Concise English and understandable delivery.'],
  },
  refs: [{ label: 'Google SRE Workbook', url: 'https://sre.google/workbook/table-of-contents/' }],
  challenges: [
    sp('spoken-1', 'foundational', 'Explain a Bash retry script', 'Explain in 30 to 60 seconds how a bounded retry script for a health endpoint works and why it is bounded.',
      'The problem is a health endpoint that fails briefly after a deploy. My script takes a maximum number of attempts, a delay and the command. It validates those arguments first, then loops from one to the maximum. Each attempt runs the command with its arguments intact, and logs the attempt number and exit status to stderr. It exits zero on the first success and sleeps between attempts, but not after the last one. The trade-off is that a fixed delay is simple but may be too slow or too aggressive, so I would use backoff for real systems. It is bounded so a dead service cannot hang the job forever, and I would verify it with a command that fails twice and then succeeds.'),
    sp('spoken-2', 'practical', 'Explain a CrashLoopBackOff diagnosis', 'Explain in 30 to 60 seconds how you diagnose a Pod in CrashLoopBackOff and what you avoid doing.',
      'A Pod in CrashLoopBackOff means the container keeps starting and exiting. First I check the Pod state and exit code with kubectl describe, then I read the previous container logs, because the current one may be empty. I also read the events and compare with the last rollout. An exit code of 137 with OOMKilled points to the memory limit, while exit one with a log message points to an application or config error. I avoid deleting the Pod or restarting the Deployment first, because that destroys evidence. Once the cause is clear, I choose the smallest reversible fix, such as a config correction or a rollback, and verify that restarts stop.'),
    sp('spoken-3', 'practical', 'Explain a SQL query with a LEFT JOIN', 'Explain in 30 to 60 seconds a T-SQL query that reports incident counts per service, including services with zero incidents.',
      'The report must show every service, even when it had no incidents in the period. So I start from the list of services and use a LEFT JOIN to the incidents, and I put the date filter in the ON clause. If I put it in WHERE, the services with zero rows would disappear. Then I group by service and count the incident ID, not star, so the unmatched rows count as zero. I order by service name as a tiebreaker so the output is deterministic. The trade-off is that a join to a many-sided table can multiply rows, so I count distinct incident IDs when other joins are present.'),
    sp('spoken-4', 'advanced', 'Explain a blocking investigation', 'Explain in 30 to 60 seconds how you tell blocking from a deadlock in SQL Server and what you do first.',
      'Blocking is one session waiting for a lock held by another, and it clears when the holder commits. A deadlock is a cycle, where two sessions wait for each other, and SQL Server resolves it by killing one victim with error 1205. For blocking I query the request DMV for blocking session IDs and find the head blocker, then look at its open transaction and last statement. I contact the owner before any kill, because a kill rolls back work. For a deadlock I capture the deadlock graph and fix the access order or shorten transactions. The trade-off is speed versus safety, so I verify afterwards that waits have cleared.'),
    sp('spoken-5', 'advanced', 'Explain an incident update', 'Explain in 30 to 60 seconds how you would brief a manager on an ongoing incident when the cause is not yet known.',
      'Right now about eight percent of payments fail, starting at 14:02 UTC. We know a release finished one minute earlier and that the database looks healthy. We do not know the cause yet, and I will not claim one. We paused further rollouts and are comparing the release with the previous version. If that confirms it, we will ask for approval to roll back, which is the smallest reversible action. The trade-off is that waiting costs a few more failed payments, but a wrong rollback could add risk. I will give the next update at 14:45 UTC, or sooner if the impact changes.'),
  ],
};
