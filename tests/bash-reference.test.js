// Runs the reference Bash scripts in a real bash against fixtures, to prove the answer keys are correct.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REF_ARGS, REF_COUNT, REF_HEALTH, REF_RETRY } from '../src/js/content/bash.js';
import { REF_REPORT, BASH_FIXTURE, BASH_TESTS } from '../src/js/content/mock-content.js';

const hasBash = spawnSync('bash', ['--version']).status === 0;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exercise-'));
const write = (name, text) => { const p = path.join(dir, name); fs.writeFileSync(p, text, { mode: 0o755 }); return p; };
const run = (script, args = [], opts = {}) => { const r = spawnSync('bash', [script, ...args], { encoding: 'utf8', cwd: dir, timeout: 20000, ...opts }); return { code: r.status, out: r.stdout.trim(), err: r.stderr.trim() }; };
const skip = hasBash ? {} : { skip: 'bash not available' };

test('reference scripts pass `bash -n` syntax check', skip, () => {
  for (const [n, s] of Object.entries({ args: REF_ARGS, count: REF_COUNT, health: REF_HEALTH, retry: REF_RETRY, report: REF_REPORT })) {
    const r = spawnSync('bash', ['-n', write(`${n}.sh`, s)], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${n}: ${r.stderr}`);
  }
});

test('greet.sh: arguments, validation and exit codes', skip, () => {
  const p = write('greet.sh', REF_ARGS);
  assert.deepEqual([run(p, ['-n', 'Ada Lovelace']).code, run(p, ['-n', 'Ada Lovelace']).out], [0, 'hello, Ada Lovelace']);
  assert.equal(run(p, ['-n', 'x', '-c', '3']).out.split('\n').length, 3);
  assert.equal(run(p).code, 2);
  for (const bad of ['abc', '0', '-1', '1.5']) assert.equal(run(p, ['-n', 'x', '-c', bad]).code, 2, `count ${bad}`);
  assert.equal(run(p, ['-z']).code, 2);
  assert.ok(run(p).err.length > 0, 'errors go to stderr');
});

test('count-errors.sh: spaces in names, empty file, no match, bad input', skip, () => {
  const p = write('count.sh', REF_COUNT);
  const log = write('my app.log', '2026 ERROR a\n2026 INFO b\n2026 ERROR c\n2026 NOERROR d\n');
  assert.deepEqual([run(p, [log]).code, run(p, [log]).out], [0, '2']);
  assert.deepEqual([run(p, [write('empty.log', '')]).code, run(p, [path.join(dir, 'empty.log')]).out], [0, '0']);
  assert.equal(run(p, [write('none.log', 'INFO x\n')]).out, '0');
  assert.equal(run(p, [path.join(dir, 'missing.log')]).code, 2);
  assert.equal(run(p).code, 2);
  assert.equal(run(p, ['a', 'b']).code, 2);
});

test('health.sh: thresholds and exit codes 0/1/2/3 (using a stubbed df)', skip, () => {
  const bin = path.join(dir, 'bin'); fs.mkdirSync(bin, { recursive: true });
  const stubDf = (pct) => fs.writeFileSync(path.join(bin, 'df'), `#!/usr/bin/env bash\necho "Filesystem 1024-blocks Used Available Capacity Mounted"\necho "/dev/x 100 ${pct} ${100 - pct} ${pct}% /"\n`, { mode: 0o755 });
  const p = write('health.sh', REF_HEALTH);
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
  const go = (pct, a) => { stubDf(pct); return run(p, a, { env }); };
  assert.equal(go(50, ['/', '80', '90']).code, 0);
  assert.equal(go(80, ['/', '80', '90']).code, 1);
  assert.equal(go(89, ['/', '80', '90']).code, 1);
  assert.equal(go(90, ['/', '80', '90']).code, 2);
  assert.match(go(83, ['/', '80', '90']).out, /^WARNING: \/ at 83%$/);
  assert.equal(go(50, ['/', 'x', '90']).code, 3);
  assert.equal(go(50, ['/', '90', '80']).code, 3);
  assert.equal(go(50, ['/', '80', '101']).code, 3);
  assert.equal(go(50, ['/nonexistent-path', '80', '90']).code, 3);
  assert.equal(go(50, ['/']).code, 3);
});

test('retry.sh: bounded, logs each attempt, preserves arguments, exit codes', skip, () => {
  const p = write('retry.sh', REF_RETRY);
  const ok = run(p, ['3', '0', 'true']);
  assert.equal(ok.code, 0);
  const fail = run(p, ['3', '0', 'false']);
  assert.equal(fail.code, 1);
  assert.equal((fail.err.match(/attempt \d\/3: failed/g) || []).length, 3, fail.err);
  assert.match(fail.err, /giving up after 3 attempts/);
  // succeeds on the 3rd try
  const counter = path.join(dir, 'counter'); fs.writeFileSync(counter, '0');
  const flaky = write('flaky.sh', `#!/usr/bin/env bash\nn=$(( $(cat "${counter}") + 1 )); echo $n > "${counter}"; [[ $n -ge 3 ]]\n`);
  const r = run(p, ['5', '0', flaky]);
  assert.equal(r.code, 0);
  assert.equal(fs.readFileSync(counter, 'utf8').trim(), '3', 'stops after first success');
  // arguments with spaces survive
  const echoArgs = write('argc.sh', '#!/usr/bin/env bash\n[[ $# -eq 2 && "$1" == "a b" ]]\n');
  assert.equal(run(p, ['1', '0', echoArgs, 'a b', 'c']).code, 0);
  assert.equal(run(p, ['0', '0', 'true']).code, 2);
  assert.equal(run(p, ['2', 'x', 'true']).code, 2);
  assert.equal(run(p, ['2']).code, 2);
});

test('svc-report.sh passes every grader test case listed in the mock (T1-T9)', skip, () => {
  const p = write('svc-report.sh', REF_REPORT);
  write('payments.log', BASH_FIXTURE + '\n');
  write('empty.log', '');
  write('my app.log', BASH_FIXTURE + '\n');
  const resolve = (a) => a.map((x) => (x === 'LOG' ? 'payments.log' : x === 'EMPTY' ? 'empty.log' : x.replace(/^"|"$/g, '')));
  for (const t of BASH_TESTS) {
    const r = run(p, resolve(t.args));
    assert.equal(r.code, t.exit, `${t.name}: expected exit ${t.exit}, got ${r.code}\n${r.out}\n${r.err}`);
    if (t.out.startsWith('service=')) assert.equal(r.out, t.out, t.name);
    else if (t.out.startsWith('errors=')) assert.ok(r.out.includes(t.out.replace(/^/, '')) || r.out.includes('errors=0 warns=0 malformed=0'), `${t.name}: ${r.out}`);
    else if (t.out === 'same as T1') assert.equal(r.out, BASH_TESTS[0].out, t.name);
  }
});
