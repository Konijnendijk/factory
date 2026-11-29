import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { commentFlow, issueFlow, marker } from './core.mjs';
import { discover, getSpecs } from './github.mjs';

const tags = (...names) => names.map((name) => ({ name }));
const issue = { state: 'open', labels: tags('factory-managed') };
const ready = { ...issue, labels: tags('factory-managed', 'ready-for-implementation') };
const pr = { ...issue, pull_request: {} };
const comment = { body: '@factory-bot please correct the typo' };

test('issue routes honor labels, open state, and existing PRs', () => {
  assert.equal(issueFlow(issue), 'refinement');
  assert.equal(issueFlow(ready), 'implementation');
  assert.equal(issueFlow(ready, true), null);
  assert.equal(issueFlow({ ...issue, labels: tags('factory-managed', 'pending-questions') }), null);
  assert.equal(issueFlow({ ...issue, state: 'closed' }), null);
  assert.equal(issueFlow({ ...issue, labels: tags('ready-for-implementation') }), null);
  assert.equal(issueFlow(pr), null);
});

test('comment routes distinguish feedback from closed PR spec conversion', () => {
  const command = { body: '  @FACTORY-BOT spec-to-issues\nplease' };
  const closed = { state: 'closed', labels: [] };
  assert.equal(commentFlow(comment, pr, 'factory-bot'), 'pr-comments');
  assert.equal(commentFlow(comment, { ...pr, labels: [] }, 'factory-bot'), null);
  assert.equal(commentFlow(comment, closed, 'factory-bot'), null);
  assert.equal(commentFlow(command, closed, 'factory-bot'), 'spec-to-issues');
  assert.equal(commentFlow({ body: '@factory-bot2 spec-to-issues' }, closed, 'factory-bot'), null);
  assert.equal(commentFlow({ body: 'thanks @factory-bot spec-to-issues' }, closed, 'factory-bot'), null);
});

test('poll routes issue snapshots and both kinds of PR comments without replaying old commands', () => {
  const cursor = '2026-01-01T12:01:00.000Z';
  const cutoff = '2026-01-01T12:02:00.000Z';
  const prURL = (number) => `https://api.github.com/repos/example/example/issues/${number}`;
  const c = { ...comment, user: { login: 'maintainer' }, created_at: '2026-01-01T12:01:20Z' };
  const fake = {
    pages(path) {
      if (path.startsWith('issues?')) return [{ ...issue, number: 1, updated_at: c.created_at }, { ...ready, number: 2 }, pr];
      if (path.startsWith('issues/comments')) return [
        { ...c, id: 21, issue_url: prURL(3) },
        { ...c, id: 22, issue_url: prURL(4) }, // A normal issue comment.
        { ...c, id: 23, issue_url: prURL(3), user: { login: 'factory-bot' } },
        { ...c, id: 24, issue_url: prURL(3), created_at: '2026-01-01T12:00:30Z' },
        { ...c, id: 25, issue_url: prURL(5), body: '@factory-bot spec-to-issues', created_at: '2026-01-01T12:01:00Z' },
        { ...c, id: 26, issue_url: prURL(3), created_at: '2026-01-01T12:02:00Z' },
      ];
      assert.match(path, /^pulls\/comments/);
      return [{ ...c, id: 31, pull_request_url: 'https://api.github.com/repos/example/example/pulls/3' }];
    },
    issue: (number) => ({ 3: pr, 4: issue, 5: { ...pr, state: 'closed' } })[number],
    openPRs: () => [2], linkedPR: (number, linked) => linked.includes(number),
  };
  const jobs = discover(fake, { bot: 'factory-bot', login: 'factory-bot', cursor, since: cursor, cutoff });
  assert.deepEqual(jobs.map(({ key }) => key), [
    'spec-to-issues:issue:25', 'pr-comments:issue:21', 'pr-comments:review:31', 'refinement:1:2026-01-01T12:01:20Z',
  ]);
});

test('spec materialization only reads added Markdown blobs and rejects incomplete lists', () => {
  const fake = {
    pages: () => [
      { status: 'added', filename: 'spec/one.MD', sha: '1' },
      { status: 'renamed', filename: 'spec/two.md', sha: '2' },
      { status: 'added', filename: 'src/main.js', sha: '3' },
    ],
    api(path) {
      assert.equal(path, 'git/blobs/1');
      return { encoding: 'base64', size: 4, content: 'c3BlYw==' };
    },
  };
  assert.deepEqual(getSpecs(fake, { number: 2, changed_files: 3 }), [{ path: 'spec/one.MD', text: 'spec' }]);
  assert.throws(() => getSpecs(fake, { number: 2, changed_files: 4 }), /incomplete/);
  assert.throws(() => getSpecs(fake, { number: 2, changed_files: 3001 }), /3,000/);
  assert.throws(() => marker('unsafe-->'), /Invalid/);
});

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const task = 'bootstrap/.factory-local/jobs/0123456789abcdef-AbCdEf/task.json';
const run = (name, globals) => {
  const source = readFileSync(new URL(`./workflows/${name}.js`, import.meta.url), 'utf8').replace(/^export const meta/, 'const meta');
  return new AsyncFunction(...Object.keys(globals), source)(...Object.values(globals));
};
test('refinement rejects missing clarification and accepts a ready decision', async () => {
  const args = { task };
  const ready = { decision: 'ready', body: '' };
  assert.deepEqual(await run('refinement', { args, agent: () => ready }), ready);
  await assert.rejects(run('refinement', { args, agent: () => ({ decision: 'questions', body: ' ' }) }), /clarification/);
});

test('spec drafting fails closed instead of publishing a partial batch', async () => {
  const args = { task };
  const empty = { issues: [], error: '' };
  assert.deepEqual(await run('spec-to-issues', { args, agent: () => empty }), empty);
  const partial = { issues: [{ title: 'Partial', body: 'Incomplete' }], error: 'Too many issues' };
  await assert.rejects(run('spec-to-issues', { args, agent: () => partial }), /Too many issues/);
});

const planStep = { status: 'step', next: 'Fix the test', summary: 'Remaining', title: '', body: '' };
const planReady = { status: 'ready', next: '', summary: 'CI passed', title: 'Fix the test', body: 'Tested locally' };

test('implementation reassesses a failed check, then returns a release-ready plan', async () => {
  const outputs = [planStep, { status: 'fail', summary: 'Test failed' }, planStep, { status: 'pass', summary: 'Test passed' }, planReady];
  const phases = [];
  const result = await run('implementation', {
    args: { task, maxSteps: 2 },
    agent: (prompt, options) => {
      phases.push(options.phase);
      assert.match(prompt, /node bootstrap\/local-ci/);
      if (phases.length === 3) assert.match(prompt, /Test failed/);
      return outputs.shift();
    },
    log: assert.fail,
  });
  assert.deepEqual(result, planReady);
  assert.deepEqual(phases, ['Plan and reassess', 'Implement and test', 'Plan and reassess', 'Implement and test', 'Plan and reassess']);
});

test('implementation exhaustion is explicit and feedback reuses the loop', async () => {
  const lines = [];
  const result = await run('implementation', { args: { task, maxSteps: 1 }, agent: (_prompt, options) =>
    options.phase === 'Plan and reassess' ? planStep : { status: 'fail', summary: 'Test failed' }, log: (line) => lines.push(line) });
  assert.equal(result.status, 'exhausted');
  assert.match(lines[0], /Stopped at 1 implementation steps/);
  const args = { task, maxSteps: 2 };
  assert.deepEqual(await run('pr-comments', { args, workflow: (ref, childArgs) => {
    assert.equal(ref.scriptPath, 'bootstrap/workflows/implementation.js');
    assert.deepEqual(childArgs, args);
    return planReady;
  } }), planReady);
});
