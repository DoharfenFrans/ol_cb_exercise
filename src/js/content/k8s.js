import { mcq, order, rubric, crit } from './helpers.js';

const M = 'k8s';

export default {
  id: M, day: 2, title: 'Kubernetes troubleshooting', minutes: 100, difficulty: 'Practical to advanced', short: 'Pending, CrashLoop, ImagePull, probes, Services, rollouts',
  objectives: [
    'Use describe, events, logs (current and --previous), rollout and endpoints in a sensible order.',
    'Diagnose Pending, CrashLoopBackOff, ImagePullBackOff, OOMKilled, probe failures and Services with no endpoints.',
    'State what each command output proves and what it does not.',
    'Choose safe mitigations (rollback, scale, config fix) and verify recovery.',
  ],
  lessons: [
    {
      id: 'k8s.workflow', title: 'The troubleshooting loop and workload objects', minutes: 15,
      md: `
You already know the objects. Only the parts that drive diagnosis are listed here.

| Object | Troubleshooting relevance |
|---|---|
| Deployment → ReplicaSet → Pod | \`rollout status/history/undo\`; a new ReplicaSet per template change |
| StatefulSet | stable identity, ordered rollout; one stuck pod blocks the next; PVCs persist |
| DaemonSet | one pod per eligible node; taints can exclude nodes |
| Job / CronJob | \`backoffLimit\`, \`restartPolicy\`, concurrency policy, completed pods retained |
| Control plane | API server, scheduler (places Pods), controller-manager (reconciles); kubelet runs Pods on the node |

**Evidence order (read-only first):**

1. \`kubectl get deploy,rs,pods -n NS -o wide\`: desired vs ready, restarts, node.
2. \`kubectl describe pod POD -n NS\`: **State**, **Last State** (reason, exit code), **Events** at the bottom.
3. \`kubectl logs POD -n NS [-c CONTAINER]\` and \`--previous\` for the crashed instance.
4. \`kubectl get events -n NS --sort-by=.lastTimestamp\`.
5. \`kubectl get svc,endpoints\` (or \`endpointslices\`) for traffic problems.
6. Recent change: \`kubectl rollout history deploy/NAME\`.

**Context:** this module uses generic Kubernetes. If you know OpenShift, the same ideas apply (Routes play the role of Ingress, \`oc\` mirrors \`kubectl\`, and Projects wrap namespaces). It is context only and not required.

**Safety:** collect evidence *before* \`delete pod\`, \`rollout restart\` or scaling. A restart destroys the previous container's logs and the in-memory state you may need. Know the blast radius: a Deployment change restarts every replica, a node drain moves everything on it.
`,
    },
    {
      id: 'k8s.states', title: 'Pod states and what they point to', minutes: 20,
      md: `
| Status / reason | Meaning | First evidence |
|---|---|---|
| **Pending** | Not scheduled (or waiting on volumes) | \`describe\` Events: \`FailedScheduling\` message |
| **ImagePullBackOff / ErrImagePull** | Kubelet cannot pull the image | Events: exact error (not found, unauthorized, timeout) |
| **CrashLoopBackOff** | Container starts, exits, kubelet backs off restarts | \`logs --previous\`, Last State exit code |
| **OOMKilled** (exit 137, reason OOMKilled) | Container exceeded its memory **limit** | Last State, limits, memory metrics |
| **Error / exit 1** | App error | logs |
| **Running but not Ready** | Readiness probe failing | \`describe\` probe events, endpoints |
| **CreateContainerConfigError** | Missing ConfigMap/Secret key | Events name the missing object |
| **Evicted** | Node pressure (disk, memory) | node conditions |

**Pending causes in \`FailedScheduling\`:**
- \`Insufficient cpu/memory\`: **requests** exceed any node's free allocatable.
- \`node(s) had untolerated taint\`: add a toleration or use other nodes.
- \`didn't match Pod's node affinity/selector\`: labels.
- \`pod has unbound immediate PersistentVolumeClaims\`: storage.
- Namespace **ResourceQuota** exceeded: error is on the *ReplicaSet* (\`kubectl describe rs\`), and the Pod is never created.

**Exit codes:** 1 app error, 137 = 128+9 SIGKILL (OOM or forced kill), 139 segfault, 143 SIGTERM.

**ImagePull sub-causes:** typo in tag/name, image missing, private registry without \`imagePullSecrets\`, registry rate limit, network/DNS from the node.
`,
    },
    {
      id: 'k8s.probes', title: 'Probes, resources, Services and config', minutes: 25,
      md: `
**Probes**
- **Startup**: gives slow-starting apps time. Others are disabled until it succeeds.
- **Readiness**: failing means the Pod is removed from Service endpoints (**no restart**).
- **Liveness**: failing means the kubelet **restarts** the container. An aggressive liveness probe on a slow or overloaded app creates restart loops.

**Resources:** *requests* drive scheduling. *limits* are enforced at runtime: exceeding a memory limit kills the container (OOMKilled); CPU over the limit is throttled, not killed. **LimitRange** sets defaults and bounds per namespace; **ResourceQuota** caps the total.

**Service with no traffic**
\`\`\`bash
kubectl get svc web -n shop -o wide            # selector and ports
kubectl get endpoints web -n shop              # empty = no ready Pods match
kubectl get pods -n shop --show-labels         # do labels match the selector?
kubectl describe svc web -n shop
\`\`\`
Empty endpoints means: selector matches nothing, matching Pods are not Ready, or the \`targetPort\` is wrong. Types: **ClusterIP** (internal), **NodePort** (port on every node), **LoadBalancer** (cloud LB). **Ingress** routes HTTP(S) by host/path to Services via a controller. DNS name: \`svc.namespace.svc.cluster.local\`.

**Config:** ConfigMaps and Secrets are injected as env vars (read at start, need a restart to change) or mounted files (update eventually, unless \`subPath\`). A missing key causes \`CreateContainerConfigError\`.

**Storage:** a PVC stuck in \`Pending\` (no matching PV/StorageClass, wrong zone) keeps the Pod Pending or ContainerCreating. Look at \`describe pvc\` events.

**RBAC basics:** \`Forbidden\` errors name the user/service account, verb and resource. Check with \`kubectl auth can-i VERB RESOURCE --as=system:serviceaccount:NS:SA\`.
`,
    },
    {
      id: 'k8s.rollout', title: 'Rollouts and multi-symptom incidents', minutes: 15,
      md: `
\`\`\`bash
kubectl rollout status deploy/web -n shop
kubectl rollout history deploy/web -n shop
kubectl rollout history deploy/web -n shop --revision=7    # what changed
kubectl rollout undo deploy/web -n shop                    # mitigation: needs approval
\`\`\`

A stuck rollout with \`maxUnavailable: 0\` keeps old Pods serving while new ones fail readiness, which limits the impact. \`rollout undo\` is a valid mitigation when evidence ties the failure to the new revision, but state that it hides the failure rather than fixing it, and capture logs first.

**Multi-symptom reasoning:** several symptoms can share one cause or be several causes. List each symptom, its evidence, and the single hypothesis that explains the most. Example: new revision → readiness failing (DB timeout) → fewer ready replicas → higher load on the rest → memory climbs → OOMKilled. The OOM is a *consequence*, not the first cause.
`,
    },
  ],
  commands: [
    { cmd: 'kubectl get pods -n shop -o wide', lang: 'bash', explain: 'Status, restarts, node and IP for each Pod.' },
    { cmd: 'kubectl describe pod web-7d9f -n shop', lang: 'bash', explain: 'State, Last State (exit code/reason), probes, requests/limits, Events.' },
    { cmd: 'kubectl logs web-7d9f -n shop --previous', lang: 'bash', explain: 'Logs of the previous (crashed) container instance.' },
    { cmd: 'kubectl get events -n shop --sort-by=.lastTimestamp', lang: 'bash', explain: 'Chronological events for the namespace.' },
    { cmd: 'kubectl get endpoints web -n shop', lang: 'bash', explain: 'Ready Pod addresses behind a Service. Empty means no traffic can reach.' },
    { cmd: 'kubectl rollout history deploy/web -n shop', lang: 'bash', explain: 'Revisions, to correlate a failure with a change.' },
    { cmd: 'kubectl top pod -n shop', lang: 'bash', explain: 'Current CPU/memory (needs metrics-server).' },
    { cmd: 'kubectl describe resourcequota -n shop', lang: 'bash', explain: 'Used vs hard limits for the namespace.' },
    { cmd: 'kubectl auth can-i get secrets -n shop --as=system:serviceaccount:shop:web', lang: 'bash', explain: 'Test RBAC without changing anything.' },
  ],
  checklist: {
    title: 'How to reason about a failing workload',
    steps: [
      'Which object is unhealthy and what does desired vs ready say?',
      'Read Pod State, Last State, exit code and Events before anything else.',
      'Read current and previous logs. Note timestamps.',
      'Compare with the last change: rollout history, config, image tag, quota.',
      'Form a hypothesis. Name the next command that would disprove it.',
      'Mitigate with the smallest reversible action, then verify from the user view.',
    ],
  },
  refs: [
    { label: 'Kubernetes concepts', url: 'https://kubernetes.io/docs/concepts/' },
    { label: 'Debugging Pods', url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/' },
    { label: 'Debugging Services', url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/' },
    { label: 'Resource management for containers', url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/' },
    { label: 'Liveness, readiness and startup probes', url: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/' },
    { label: 'kubectl reference', url: 'https://kubernetes.io/docs/reference/kubectl/' },
  ],
  challenges: [
    mcq({
      id: 'k8s-1', module: M, level: 'foundational', topic: 'CrashLoopBackOff', title: 'Diagnose a CrashLoopBackOff',
      prompt: `\`\`\`
$ kubectl get pod api-6c8b7d-x2k4q -n shop
NAME              READY   STATUS             RESTARTS      AGE
api-6c8b7d-x2k4q  0/1     CrashLoopBackOff   6 (82s ago)   9m

$ kubectl describe pod api-6c8b7d-x2k4q -n shop   (excerpt)
    State:          Waiting (Reason: CrashLoopBackOff)
    Last State:     Terminated (Reason: Error, Exit Code: 1)

$ kubectl logs api-6c8b7d-x2k4q -n shop --previous
FATAL: cannot parse config: missing key "DB_HOST"
\`\`\`
What is the most defensible conclusion and next step?`,
      hints: ['Which output tells you why the *previous* run ended?'],
      opts: [
        ['The container exits with an application error caused by a missing `DB_HOST` setting. Check how config is injected (ConfigMap/Secret/env) and recent config changes.', true, 'Exit code 1 plus the previous log gives direct evidence. The next evidence is the config source and recent changes.'],
        ['The node is out of memory. Drain the node.', false, 'Exit code 1 and an application message do not indicate OOM (that would be 137, OOMKilled).'],
        ['The image is corrupt. Delete the Pod repeatedly until it works.', false, 'The container started and ran the app. Deleting loses evidence and fixes nothing.'],
        ['The readiness probe is failing. Increase its timeout.', false, 'The container is terminating, not merely unready.'],
      ],
      steps: '1. Status CrashLoopBackOff, restarts climbing. 2. Last State exit 1, not 137. 3. `--previous` logs name the missing key. 4. Next: `kubectl get deploy -o yaml` for env/configMapRef, `kubectl rollout history` for the recent change.',
      evidence: '`Exit Code: 1` and `missing key "DB_HOST"` in the previous logs.',
      mistakes: 'Reading only current logs (the restarting container may have none). Restarting before reading `--previous`.',
      interview: '"CrashLoop is a symptom. Last state and previous logs show the app exits on a missing DB_HOST, so I check the config source and the last change."',
      related: ['k8s.states'],
    }),
    mcq({
      id: 'k8s-2', module: M, level: 'foundational', topic: 'Pending', title: 'Diagnose a Pending pod',
      prompt: `\`\`\`
$ kubectl describe pod batch-0 -n data   (Events)
Warning  FailedScheduling  default-scheduler
  0/5 nodes are available: 3 Insufficient memory, 2 node(s) had untolerated taint {dedicated: gpu}.

Requests: cpu 500m, memory 24Gi
Node allocatable memory (largest worker): 16Gi
\`\`\`
Which statement is best supported?`,
      hints: ['Compare the request with the largest node.'],
      opts: [
        ['The Pod requests more memory than any worker can provide, and two nodes are excluded by a taint. The scheduler cannot place it.', true, 'Both the numbers and the event support this. Fix the request, add capacity or add a toleration if appropriate.'],
        ['The image cannot be pulled.', false, 'That would be ImagePullBackOff after scheduling. The Pod is not even scheduled.'],
        ['The liveness probe is failing.', false, 'Probes run after scheduling and start.'],
        ['The namespace ResourceQuota is exceeded.', false, 'Quota errors appear on ReplicaSet/StatefulSet creation events as `exceeded quota`. This event is a scheduling failure.'],
      ],
      steps: '`FailedScheduling` event: 3 nodes insufficient memory (24Gi > 16Gi), 2 tainted. Mitigation options: lower the request if it is oversized (check actual use), add a larger node, or add a toleration (only if workload should run on GPU nodes).',
      evidence: 'Request 24Gi vs allocatable 16Gi, plus the taint message.',
      mistakes: 'Removing taints to "make it fit". Raising node count without checking the size of nodes.',
      interview: '"The scheduler event is explicit: no node can fit 24Gi and two are tainted. I check whether the request is realistic before changing capacity."',
      related: ['k8s.states'],
    }),
    mcq({
      id: 'k8s-3', module: M, level: 'practical', topic: 'ImagePullBackOff', title: 'Diagnose ImagePullBackOff',
      prompt: `\`\`\`
Events:
  Normal   Scheduled  pod/web-5f6   Successfully assigned shop/web-5f6 to node-3
  Normal   Pulling    pod/web-5f6   Pulling image "registry.example.internal/shop/web:v2.4.1"
  Warning  Failed     pod/web-5f6   Failed to pull image: rpc error: code = Unknown desc = pull access denied, repository does not exist or may require authorization
  Warning  Failed     pod/web-5f6   Error: ErrImagePull
  Normal   BackOff    pod/web-5f6   Back-off pulling image
\`\`\`
\`v2.4.0\` of the same image pulls fine on other Pods. Which are the best next checks? Select **all**.`,
      multi: true,
      opts: [
        ['Verify the tag `v2.4.1` exists in the registry (typo or not pushed yet).', true, '"repository does not exist" can mean a missing tag. A new tag is the only difference.'],
        ['Check that the Pod uses a valid `imagePullSecrets` for this repository and the secret has not expired.', true, '"may require authorization" is also consistent with credentials.'],
        ['Test pulling from node-3 (network/DNS to the registry).', true, 'Distinguishes node-specific network problems.'],
        ['Increase the memory limit.', false, 'Memory is irrelevant to pulling.'],
        ['Change `imagePullPolicy` to `Never` to fix it.', false, 'Never means the image must already exist on the node. It would hide the real issue and fail.'],
      ],
      steps: 'Compare what differs: only the tag. Events say "does not exist or may require authorization", two candidate causes (missing tag, auth) and a third environment candidate (node network).',
      evidence: 'Event text and that v2.4.0 works elsewhere.',
      mistakes: 'Assuming auth only. Not checking whether the CI pipeline pushed the tag.',
      interview: '"Pull access denied is ambiguous: missing tag or credentials. I verify the tag in the registry and the pull secret, then test from the node."',
      related: ['k8s.states'],
    }),
    mcq({
      id: 'k8s-4', module: M, level: 'practical', topic: 'Service endpoints', title: 'Service has no endpoints',
      prompt: `\`\`\`
$ kubectl get svc web -n shop -o wide
NAME  TYPE       CLUSTER-IP    PORT(S)  SELECTOR
web   ClusterIP  10.96.14.20   80/TCP   app=web,tier=frontend

$ kubectl get endpoints web -n shop
NAME  ENDPOINTS   AGE
web   <none>      3d

$ kubectl get pods -n shop --show-labels
NAME         READY  STATUS   LABELS
web-5f6-a    1/1    Running  app=web,tier=front
web-5f6-b    1/1    Running  app=web,tier=front
\`\`\`
What is the most likely cause?`,
      opts: [
        ['Selector mismatch: the Service selects `tier=frontend` but Pods have `tier=front`.', true, 'Pods are Ready, so readiness is not the issue. The labels differ.'],
        ['The Pods are failing readiness probes.', false, 'READY is 1/1.'],
        ['DNS is broken in the cluster.', false, 'DNS resolves the ClusterIP. The endpoints list is empty regardless.'],
        ['The Service type must be LoadBalancer.', false, 'Type does not affect endpoint selection.'],
      ],
      steps: 'Empty endpoints, Pods ready → compare selector with labels → mismatch. Fix the label or the selector via normal change process. Verify endpoints populated and traffic works.',
      evidence: 'Selector `tier=frontend` vs labels `tier=front`.',
      mistakes: 'Restarting Pods. Blaming DNS.',
      interview: '"No endpoints with ready Pods means a selector problem. I diff selector and labels."',
      related: ['k8s.probes'],
    }),
    rubric({
      id: 'k8s-5', module: M, level: 'practical', topic: 'OOMKilled', title: 'OOMKilled: what to collect and do', minutes: 8,
      prompt: `\`\`\`
Containers:
  worker:
    State:       Running
    Last State:  Terminated  Reason: OOMKilled  Exit Code: 137
    Restart Count: 9
    Limits:      memory: 512Mi
    Requests:    memory: 256Mi
\`\`\`
Answer in 4 to 7 sentences: what this proves, what it does not prove, **the next three commands** (name them), and one safe mitigation with how you verify it.`,
      hints: ['Exit 137 plus OOMKilled is about the memory limit.', 'Increasing a limit has costs.'],
      parts: [{
        id: 'a', label: 'Answer', input: 'text', minWords: 45,
        criteria: [
          crit('proves', 'States the container exceeded its memory limit (cgroup), not necessarily a leak', 3, { any: [/limit/i], all: [/(exceed|over|hit|reach)/i] }, 'The evidence proves the container went beyond its 512Mi limit and was killed.', 'objective'),
          crit('notproves', 'Notes it does not prove leak vs undersized limit vs load', 2, { any: [/leak/i, /undersiz/i, /too low/i, /not (prove|show|confirm)/i, /does(n.t| not) (prove|show|tell)/i, /unknown/i] }, 'State what is unproven: leak, a too-low limit or traffic.'),
          crit('cmds', 'Names at least three useful commands', 3, { any: [/kubectl\s+(top|logs|describe|get\s+events|get\s+pod[^\n]*-o\s+yaml)/i], atLeast: 1, all: [/kubectl/i] }, 'Name commands such as `kubectl top pod`, `kubectl logs --previous`, `kubectl describe pod`, `kubectl get events`.', 'objective'),
          crit('prev', 'Includes previous logs or memory trend/metrics', 2, { any: [/--previous|-p\b/i, /metric/i, /grafana|prometheus/i, /trend/i, /over time/i] }, 'Collect previous logs and the memory trend from monitoring.'),
          crit('mitig', 'Safe mitigation: raise limit moderately or fix, via change process', 2, { any: [/(increase|raise|bump)[^.]*(limit|memory)/i, /rollback|roll back|undo/i, /scale/i, /fix/i] }, 'Propose a measured, reversible mitigation, for example a moderate limit increase.', 'objective'),
          crit('verify', 'Verification: restarts stop, memory stays below limit', 2, { any: [/verif/i, /restart(s| count)?[^.]*(stop|stable|zero|no (more|new))/i, /monitor/i, /watch/i, /stays? (below|under)/i] }, 'Verify that restarts stop and memory stays below the limit under real load.'),
        ],
        reference: { text: 'The container hit its 512Mi memory limit and was killed (OOMKilled, exit 137), nine times so far. That proves the limit was exceeded, but not why: a leak, a limit that is too low for normal load, or a load spike are all possible. I would run kubectl top pod to see current memory, kubectl logs --previous to read the last moments before the kill, and kubectl describe pod / kubectl get events for timing and recent changes, plus look at the memory trend in monitoring around each restart. Mitigation: raise the limit moderately (for example to 768Mi) through the normal change process, or roll back if the problem began with a specific release. Verify that restart count stops increasing and memory stays below the limit under normal and peak load.' },
      }],
      steps: 'Proves: limit exceeded, kernel killed the process. Unproven: cause. Collect: top, previous logs, describe/events and trend. Mitigate with a measured limit increase or rollback. Verify with the restart count and memory graph.',
      evidence: '`OOMKilled`, `137`, `Limits memory 512Mi`, `Restart Count 9`.',
      mistakes: 'Setting the limit very high with no data. Calling it a leak without a trend. Ignoring that requests lower than limits can overcommit a node.',
      interview: '"OOMKilled proves the limit was exceeded. I need the memory trend and logs to know whether it is a leak or a sizing issue."',
      related: ['k8s.states', 'k8s.probes'],
    }),
    mcq({
      id: 'k8s-6', module: M, level: 'practical', topic: 'probes', title: 'Probe configuration behaviour', multi: true,
      prompt: `A slow-starting Java service takes ~90 s to be ready. Its liveness probe has \`initialDelaySeconds: 10\`, \`periodSeconds: 5\`, \`failureThreshold: 3\`. Select **all** correct statements.`,
      opts: [
        ['The liveness probe will likely fail before the app has started, causing the kubelet to restart the container repeatedly.', true, 'Roughly 10 + 3×5 = 25 s before restart, but startup needs 90 s.'],
        ['A startup probe with a generous failure budget protects slow startup, and liveness only begins after it succeeds.', true, 'That is the purpose of a startup probe.'],
        ['A failing readiness probe restarts the container.', false, 'Readiness only removes the Pod from Service endpoints.'],
        ['Failing readiness on all Pods causes the Service to have no endpoints.', true, 'Endpoints include only ready Pods.'],
        ['Making liveness identical to readiness is always best practice.', false, 'Liveness failures cause restarts. A dependency outage would then restart healthy processes.'],
      ],
      steps: 'Liveness restarts, readiness gates traffic, startup protects slow starts.',
      evidence: 'Timing arithmetic from the probe settings.',
      mistakes: 'Using liveness to check dependencies.',
      interview: '"Readiness gates traffic, liveness restarts, startup shields slow boots."',
      related: ['k8s.probes'],
    }),
    mcq({
      id: 'k8s-7', module: M, level: 'practical', topic: 'quota', title: 'ReplicaSet cannot create Pods',
      prompt: `\`kubectl get deploy api -n team-a\` shows \`READY 2/4\`. There are only 2 Pods and none are Pending. Which output would best confirm the cause?

\`\`\`
$ kubectl describe rs api-84c -n team-a
Warning  FailedCreate  replicaset-controller  Error creating: pods "api-84c-" is forbidden: exceeded quota: team-a-quota, requested: requests.cpu=500m, used: requests.cpu=4, limited: requests.cpu=4
\`\`\``,
      opts: [
        ['That event: the namespace ResourceQuota for CPU requests is exhausted, so the controller cannot create Pods. Pods that were never created cannot be Pending.', true, 'Quota is enforced at admission, so Pods never exist.'],
        ['The scheduler cannot find a node. Add nodes.', false, 'The Pod objects are never created, so the scheduler is not involved.'],
        ['The image is missing.', false, 'No Pods are created, so no image pull occurs.'],
        ['The node disk is full.', false, 'Not supported by the event.'],
      ],
      steps: 'Look at ReplicaSet events when Pods are missing rather than Pending.',
      evidence: '`exceeded quota ... limited: requests.cpu=4`.',
      mistakes: 'Looking only at Pod events. Raising the quota without checking if requests are oversized.',
      interview: '"If Pods do not exist, I read the ReplicaSet events. Quota failures show up there."',
      related: ['k8s.states'],
    }),
    order({
      id: 'k8s-8', module: M, level: 'practical', topic: 'safe commands', title: 'Order the evidence before action',
      prompt: `A Deployment shows 1 of 3 Pods in CrashLoopBackOff after a release. Order the actions from first to last.`,
      items: [
        ['`kubectl get deploy,rs,pods -n NS -o wide`: confirm desired vs ready and which revision the bad Pod belongs to', 'Establishes scope.'],
        ['`kubectl describe pod` on the failing Pod: Last State, exit code, Events', 'Gives reason and exit code.'],
        ['`kubectl logs --previous` for the crashed container', 'Captures the application error before restarts overwrite it.'],
        ['`kubectl rollout history` and compare revisions, config and image', 'Links symptom to a change.'],
        ['If evidence ties it to the new revision and impact justifies, `kubectl rollout undo` with approval', 'The mitigation is chosen after evidence and is reversible.'],
        ['Verify: rollout status, Ready replicas, restarts stable, user-facing health', 'Recovery is confirmed from the service perspective.'],
      ],
      steps: 'Scope → describe → previous logs → change history → mitigation → verify.',
      evidence: 'Only one Pod is failing, so check whether it differs from the others.',
      mistakes: 'Deleting the Pod first. Undoing without understanding the cause.',
      interview: '"Evidence, change correlation, minimal reversible mitigation, verification."',
      related: ['k8s.workflow', 'k8s.rollout'],
    }),
    rubric({
      id: 'k8s-9', module: M, level: 'advanced', topic: 'multi-symptom', title: 'Multi-symptom rollout incident', minutes: 14,
      prompt: `After rollout revision 12 of \`checkout\` (4 replicas), you see:

- \`READY 2/4\`; 2 old-revision Pods Ready, 2 new Pods \`0/1 Running\`, restarts 4 and 5.
- New Pods: readiness probe \`GET /ready\` failing, event \`Readiness probe failed: HTTP probe failed with statuscode: 503\`. Last State of one new Pod: \`OOMKilled\`, limit 384Mi (revision 11 had 512Mi).
- Application log of a new Pod: \`WARN db pool: timeout acquiring connection (30000ms)\`.
- The Service has 2 endpoints. Error rate 6%. The database team reports connection count near its max.

Write: (1) confirmed evidence, (2) your leading hypothesis and alternatives, (3) the next three commands/checks, (4) a safe mitigation, (5) verification. Do **not** claim a certain root cause.`,
      hints: ['Which symptoms could be consequences of another?', 'The memory limit changed in revision 12. So did the pool?'],
      parts: [{
        id: 'a', label: 'Analysis', input: 'text', minWords: 90,
        criteria: [
          crit('confirmed', 'Separates confirmed evidence from hypothesis', 3, { any: [/confirmed/i, /evidence (shows|is)/i, /facts?/i, /observed/i, /known/i] , all: [/(hypothes|likely|suspect|possibl)/i] }, 'Label what is confirmed (READY 2/4, 503 readiness, OOMKilled, pool timeout) apart from hypotheses.'),
          crit('multi', 'Considers more than one hypothesis (DB saturation, new limit/memory, config/pool size)', 3, { all: [/(database|db)/i, /(memory|limit|oom)/i], any: [/alternative/i, /also|another|or\b/i, /second/i] }, 'Offer alternatives: DB connection exhaustion, reduced memory limit, config or pool changes.'),
          crit('cmds', 'Next evidence commands (previous logs, describe, rollout history diff, DB connections/metrics)', 3, { any: [/--previous/i, /rollout history/i, /describe/i, /get events/i, /kubectl/i], atLeast: 1, all: [/kubectl/i] }, 'Name kubectl commands: `logs --previous`, `describe`, `rollout history --revision=12` and a DB connection check.', 'objective'),
          crit('diff', 'Compares revision 11 vs 12 (limit change, config, pool)', 2, { any: [/revision\s*(11|12)/i, /diff/i, /compare/i, /rollout history/i, /what changed/i] }, 'Diff revisions 11 and 12 to see exactly what changed.'),
          crit('safe', 'Safe mitigation with blast-radius awareness: old Pods keep serving; rollback with approval', 3, { any: [/rollback|roll back|undo/i, /pause/i, /scale/i], all: [/(approv|owner|team|blast|impact|old pods|existing|serving|careful)/i] }, 'Mitigate carefully: old Pods still serve, so rollback or pause the rollout with approval, and avoid raising DB load.', 'objective'),
          crit('dep', 'Considers database dependency/escalation to the DB team and avoids scaling replicas into more connections', 2, { any: [/db team|database team|dba|escalat/i, /connection (count|limit|pool)/i, /more connections/i] }, 'Involve the DB team. More replicas means more connections to an already saturated DB.'),
          crit('verify', 'Verification: rollout status, Ready replicas, 503/error rate, restarts, DB connections', 2, { any: [/verif/i, /error rate/i, /ready (replicas|pods)/i, /rollout status/i, /restarts?/i] }, 'Verify with rollout status, ready replicas, error rate and DB connection counts.'),
          crit('nocert', 'Does not state an unsupported root cause as certain', 2, { none: [/\bthe root cause is\b/i, /\bdefinitely\b/i, /\bcertainly\b/i, /\bfor sure\b/i, /\bproves? that the root\b/i] }, 'Avoid certainty words. The data supports hypotheses, not a proven root cause.'),
        ],
        reference: { text: `Confirmed: revision 12 has 2/4 Ready; the two new Pods fail readiness with 503, one was OOMKilled at a 384Mi limit (revision 11 had 512Mi), the app logs a DB pool timeout, the Service still has 2 endpoints from the old Pods, error rate is 6%, and the DB is near max connections.

Hypotheses: (leading) the new revision cannot get database connections because the DB is near saturation, so /ready returns 503, and the lower memory limit is a second problem that OOMKills it. Alternatives: the revision changed the pool size or timeout; the memory limit alone causes restarts and the pool timeouts are a side effect; the DB saturation is independent and partly caused by retries from the new Pods. The evidence does not yet decide between them.

Next evidence: kubectl logs <new-pod> --previous (last lines before the kill); kubectl rollout history deploy/checkout --revision=11 vs 12 (limits, env, pool, image); kubectl describe pod for probe settings and events; and ask the DB team for connection counts per client.

Mitigation: the old Pods still serve, so limit impact by pausing the rollout (kubectl rollout pause) and, with approval from the service owner, roll back to revision 11 if evidence ties the issue to revision 12. I would not scale replicas up, since more Pods add more DB connections.

Verify: rollout status complete, 4/4 Ready, no new restarts, error rate and 503s back to baseline, DB connection count dropping.` },
      }],
      steps: 'Facts first. Then ranked hypotheses: DB saturation (pool timeout, readiness 503), reduced memory limit (OOM), pool config change. Evidence: previous logs, revision diff, describe, DB connection counts. Mitigation: pause/rollback with approval, do not scale. Verify end to end.',
      evidence: 'Pool timeout, DB near max connections, limit 512→384Mi, 503 readiness, old Pods still Ready.',
      mistakes: 'Declaring the memory limit as root cause. Scaling out. Restarting the DB. Ignoring that old Pods still serve.',
      interview: '"I separate facts from hypotheses, diff the revisions, loop in the DB team, and pause or roll back with approval rather than scaling into a saturated database."',
      related: ['k8s.rollout', 'k8s.probes'],
    }),
    rubric({
      id: 'k8s-10', module: M, level: 'advanced', topic: 'what each output proves', title: 'Choose safe commands and say what each proves', minutes: 8,
      prompt: `Pods of \`payments\` intermittently return 502 via the Service. Name **four read-only kubectl commands** you would run first. For each, say *what it would prove or rule out*. State one command you would **avoid** at this stage and why.`,
      parts: [{
        id: 'a', label: 'Commands and reasoning', input: 'text', minWords: 60,
        criteria: [
          crit('cmds', 'Names four distinct read-only kubectl commands', 4, { any: [/kubectl\s+get\s+(pods|po|deploy)/i, /kubectl\s+describe/i, /kubectl\s+logs/i, /kubectl\s+get\s+(endpoints|endpointslices|ep)/i, /kubectl\s+get\s+events/i, /kubectl\s+top/i, /rollout\s+(history|status)/i], atLeast: 4 }, 'Name four different commands, for example get pods, describe, logs, get endpoints, get events.', 'objective'),
          crit('proves', 'Explains what each proves or rules out', 4, { any: [/proves?/i, /rules? out/i, /shows?/i, /tells? (me|us)/i, /confirms?/i, /indicates?/i], atLeast: 1, all: [/(prove|rule out|show|tell|confirm|indicate)/i] }, 'For each command, say what the output would prove or rule out.'),
          crit('avoid', 'Names a command to avoid with a reason (delete pod, rollout restart, drain)', 3, { any: [/avoid/i, /not (run|use|yet)/i, /would not/i, /don.t/i], all: [/(delete|restart|drain|scale|rollout undo|edit|apply)/i] }, 'Name a risky command (delete, rollout restart, drain) and say it destroys evidence or widens impact.', 'objective'),
          crit('ep', 'Considers endpoints/readiness and restarts for intermittent 502', 3, { any: [/endpoint/i, /readiness/i, /restart/i, /not ready/i, /terminating/i] }, 'For intermittent 502s, check endpoints/readiness and whether Pods restart or terminate.'),
        ],
        reference: { text: '1) kubectl get pods -n payments -o wide shows ready state, restarts and node spread, ruling in or out Pods flapping or all failures on one node. 2) kubectl get endpoints payments -n payments shows whether the Service sees all ready Pods; changing endpoints would point to readiness flapping. 3) kubectl describe pod <pod> shows probe failures, OOMKilled or recent events that explain restarts. 4) kubectl logs <pod> --previous (and current) shows upstream errors or crashes around the 502 timestamps. I would avoid kubectl delete pod or rollout restart at this stage, because it destroys the previous logs and changes the system before I know the cause.' },
      }],
      steps: 'Pick commands that answer separate questions: are Pods ready, does the Service see them, why do they restart, what does the app say.',
      evidence: 'Intermittent 502 through a Service usually involves endpoints or Pod readiness/restarts.',
      mistakes: 'Listing commands without saying what they prove. Choosing delete/restart first.',
      interview: '"Each command answers one question and is read-only. I avoid restarts until I have the logs."',
      related: ['k8s.workflow'],
    }),
    mcq({
      id: 'k8s-11', module: M, level: 'practical', topic: 'ConfigMap/Secret', title: 'CreateContainerConfigError',
      prompt: `\`\`\`
$ kubectl get pod billing-6d7-x1 -n fin
NAME           READY  STATUS                       RESTARTS  AGE
billing-6d7-x1 0/1    CreateContainerConfigError   0         4m

Events:
  Warning  Failed  kubelet  Error: couldn't find key DB_PASSWORD in Secret fin/billing-db
\`\`\`
The Secret \`billing-db\` exists. What is the best conclusion and next step?`,
      opts: [
        ['The Pod references a key that is not present in the Secret (renamed, missing or wrong key). Compare the key names in the Secret (names only, never print values) with the Pod spec and check the recent change.', true, 'The event names the missing key. The container never started, so there are no application logs.'],
        ['The image is missing. Check the registry.', false, 'Image problems show as ErrImagePull/ImagePullBackOff, not ConfigError.'],
        ['The application crashed. Read `logs --previous`.', false, 'The container never started. There is no previous container.'],
        ['The node is out of memory.', false, 'Not supported by the event.'],
      ],
      steps: '1. Status CreateContainerConfigError plus the event show a missing Secret key. 2. `kubectl describe secret billing-db -n fin` lists key names only. 3. Compare with `secretKeyRef` in the Deployment and check rollout history. 4. Fix the key name or the Secret through the normal change process. Env vars from a Secret or ConfigMap are read at container start, so a restart is needed after changing them.',
      evidence: '`couldn\'t find key DB_PASSWORD in Secret fin/billing-db`.',
      mistakes: 'Printing secret values to the terminal or a ticket. Looking for logs of a container that never ran.',
      interview: '"The container never started: a referenced Secret key is missing. I compare key names without printing values, then fix the reference or the Secret."',
      related: ['k8s.probes'],
    }),
    mcq({
      id: 'k8s-12', module: M, level: 'practical', topic: 'Job/CronJob', title: 'A CronJob that stopped producing results', multi: true,
      prompt: `A nightly CronJob \`report-gen\` has not produced output for 3 days. Select **all** sensible read-only checks or correct statements.`,
      opts: [
        ['`kubectl get cronjob report-gen` shows the last schedule time and whether it is suspended.', true, 'A suspended CronJob never runs and shows `SUSPEND True`.'],
        ['`kubectl get jobs` and `kubectl describe job` show failures and whether `backoffLimit` was reached.', true, 'A Job stops retrying after backoffLimit, and the Pod reason explains the failure.'],
        ['`concurrencyPolicy: Forbid` with a previous run still stuck can skip new runs.', true, 'A hung Job blocks later runs under Forbid.'],
        ['Delete the CronJob and recreate it immediately to see if it runs.', false, 'Destroys history and evidence, and may not fix the cause. Inspect first.'],
        ['Restart the Deployment of the application.', false, 'A CronJob is not part of a Deployment.'],
      ],
      steps: 'CronJob → Jobs → Pods → logs. Check suspend, schedule, concurrencyPolicy, backoffLimit, `restartPolicy` (OnFailure or Never) and Pod logs.',
      evidence: 'No output for 3 days.', mistakes: 'Recreating objects before collecting evidence.', interview: '"I walk CronJob, Job and Pod: suspended, concurrency, backoff, then the logs."',
      related: ['k8s.workflow'],
    }),
    mcq({
      id: 'k8s-13', module: M, level: 'practical', topic: 'PV/PVC', title: 'Pod stuck on a PersistentVolumeClaim',
      prompt: `\`\`\`
$ kubectl get pod db-0 -n data
db-0   0/1   Pending   0   12m

$ kubectl describe pod db-0 -n data     (Events)
Warning FailedScheduling  0/4 nodes are available: pod has unbound immediate PersistentVolumeClaims.

$ kubectl get pvc -n data
NAME        STATUS   VOLUME  CAPACITY  STORAGECLASS
data-db-0   Pending                     fast-ssd

$ kubectl describe pvc data-db-0 -n data   (Events)
Warning ProvisioningFailed  storageclass "fast-ssd" not found
\`\`\`
What is the most defensible conclusion?`,
      opts: [
        ['The PVC cannot be provisioned because the StorageClass `fast-ssd` does not exist, so the Pod cannot be scheduled. Check the available StorageClasses and the change that introduced this name. Do not delete the PVC without understanding the data impact.', true, 'The PVC events give the root of the chain: PVC Pending, then Pod Pending.'],
        ['There is not enough CPU on the nodes.', false, 'The event is about unbound PVCs, not CPU.'],
        ['The image cannot be pulled.', false, 'Not scheduled yet, so no pull.'],
        ['Delete the StatefulSet and its PVCs to start clean.', false, 'Deleting PVCs can destroy data. It is not a safe first move.'],
      ],
      steps: 'Pod Pending → read the FailedScheduling event → `get pvc` → `describe pvc` events → `get storageclass`. Fix the StorageClass name or create the class via the platform team.',
      evidence: '`pod has unbound immediate PersistentVolumeClaims` and `storageclass "fast-ssd" not found`.',
      mistakes: 'Looking only at the Pod. Deleting PVCs.', interview: '"The Pod is Pending because its PVC is Pending because the StorageClass does not exist. I follow the chain and avoid deleting data."',
      related: ['k8s.probes', 'k8s.states'],
    }),
    mcq({
      id: 'k8s-14', module: M, level: 'practical', topic: 'RBAC', title: 'Forbidden errors in an application',
      prompt: `An in-cluster app logs: \`pods is forbidden: User "system:serviceaccount:ops:reporter" cannot list resource "pods" in API group "" in the namespace "shop"\`. Which is the best approach?`,
      opts: [
        ['Confirm with `kubectl auth can-i list pods -n shop --as=system:serviceaccount:ops:reporter`, then review the Role and RoleBinding for that service account (note it is in namespace `ops` but accesses `shop`). Grant only the minimal verb and resource through the normal change process.', true, 'The message names the identity, verb, resource and namespace. The fix is least privilege, not broad rights.'],
        ['Bind `cluster-admin` to the service account so the error disappears.', false, 'Over-privileged and a security risk.'],
        ['Restart the application Pods.', false, 'A restart does not change permissions.'],
        ['Disable RBAC on the cluster.', false, 'Not appropriate and not generally possible on managed clusters.'],
      ],
      steps: 'Read the identity, verb, resource and namespace. Test with `auth can-i`. Look at Role/RoleBinding or ClusterRole/ClusterRoleBinding. Grant minimal rights.',
      evidence: 'The identity `ops:reporter`, the namespace `shop`, verb `list`.', mistakes: 'Granting cluster-admin. Missing that a Role is per namespace.', interview: '"The error already names who, what and where. I verify with can-i and grant least privilege."',
      related: ['k8s.probes'],
    }),
    mcq({
      id: 'k8s-15', module: M, level: 'advanced', topic: 'LimitRange/ResourceQuota', title: 'Namespace constraints', multi: true,
      prompt: `Pods in namespace \`team-b\` are rejected at creation with \`must specify limits.memory\`, and another Deployment shows \`exceeded quota\`. Select **all** correct statements.`,
      opts: [
        ['When a ResourceQuota covers memory, Pods without limits/requests are rejected unless a LimitRange provides defaults.', true, 'A quota on a resource requires Pods to declare it, or defaults to be injected.'],
        ['A LimitRange can set default requests/limits and min/max per container in the namespace.', true, 'That is its purpose.'],
        ['`kubectl describe resourcequota -n team-b` shows used versus hard values.', true, 'Evidence for the quota failure.'],
        ['Quota failures show up as Pending Pods in `describe pod`.', false, 'The Pod is never created. Look at ReplicaSet or StatefulSet events.'],
        ['Raising the quota is always the right fix.', false, 'First check whether requests are oversized, and agree it with the platform owner.'],
      ],
      steps: 'Read ReplicaSet events, `describe resourcequota`, `describe limitrange`, then decide between fixing requests or raising the quota.',
      evidence: 'Admission errors at creation.', mistakes: 'Looking for Pending Pods that do not exist.', interview: '"Quota and LimitRange act at admission, so I read ReplicaSet events and describe both objects."',
      related: ['k8s.states', 'k8s.probes'],
    }),
    mcq({
      id: 'k8s-16', module: M, level: 'foundational', topic: 'Services and Ingress', title: 'Service types and Ingress at a conceptual level', multi: true,
      prompt: `Select **all** correct statements. (OpenShift Routes are the equivalent of Ingress there. This course treats generic Kubernetes as the baseline, and OpenShift only as familiar context.)`,
      opts: [
        ['ClusterIP is reachable only inside the cluster.', true, 'It is the default Service type.'],
        ['NodePort opens a port on every node, and LoadBalancer asks the cloud provider for an external load balancer.', true, 'These are the external exposure types.'],
        ['An Ingress routes HTTP(S) by host and path to Services and needs an Ingress controller to work.', true, 'The Ingress resource alone does nothing without a controller.'],
        ['A Service of type LoadBalancer works the same on any cluster without a cloud integration.', false, 'It needs a provider or an add-on to allocate the load balancer. Otherwise it stays `<pending>`.'],
        ['Services find Pods by name.', false, 'They select Pods by label selectors.'],
      ],
      steps: 'Know the exposure types and that selectors are label based.', evidence: 'Generic Kubernetes behaviour.', mistakes: 'Assuming an Ingress works without a controller.', interview: '"ClusterIP internal, NodePort per node, LoadBalancer via the cloud, and Ingress needs a controller."',
      related: ['k8s.probes'],
    }),
  ],
};
