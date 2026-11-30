import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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
    openPRs: () => [2], allPRs: () => [2], linkedPR: (number, linked) => linked.includes(number),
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

import { tick } from './factory.mjs';
import { github as createGitHub } from './github.mjs';

const cfg = { repo: 'example/example', bot: 'factory-bot' };
const poll = { ...cfg, login: cfg.bot, cursor: '2026-01-01T12:01:00Z', since: '2026-01-01T12:00:59Z', cutoff: '2026-01-01T12:02:00Z' };
const snapshot = (number, item = issue) => ({ ...item, number, updated_at: poll.cursor, title: 'Work item', body: 'Issue description' });
const closingRef = (number, repo = cfg.repo) => ({ number, repository: { nameWithOwner: repo } });
const pull = (number, state, { branch = 'feature', refs = [], moreRefs = false } = {}) => ({
  number, state, headRefName: branch, closingIssuesReferences: { nodes: refs, pageInfo: { hasNextPage: moreRefs } },
});

function fakeGitHub(issues, prs = [], { incomplete = false } = {}) {
  const queries = [];
  const writes = [];
  const gh = createGitHub(cfg.repo, (args, body) => {
    assert.equal(args[0], 'api');
    const base = `repos/${cfg.repo}/`;
    if (args[1] === 'graphql') {
      assert.deepEqual(args.slice(2, 4), ['--paginate', '--slurp']);
      assert.match(args[5], /after: \$endCursor/);
      const states = /states: (.+?), first:/.exec(args[5])[1];
      assert.ok(['OPEN', '[OPEN, CLOSED, MERGED]'].includes(states));
      queries.push(states);
      const visible = prs.filter(({ state }) => states.includes(state));
      const page = (nodes, hasNextPage) => ({ data: { repository: { pullRequests: { nodes, pageInfo: { hasNextPage } } } } });
      return visible.length > 1 ? [page(visible.slice(0, 1), true), page(visible.slice(1), incomplete)] : [page(visible, incomplete)];
    }
    if (args[1] === '--method') {
      writes.push({ method: args[2], path: args[3], body });
      return {};
    }
    const path = args.at(-1);
    if (path === `${base}issues?state=open&per_page=100`) return [issues];
    const item = /^issues\/(\d+)$/.exec(path.slice(base.length));
    if (item) return issues.find(({ number }) => number === Number(item[1]));
    assert.match(path.slice(base.length), /^(?:issues(?:\/\d+)?|pulls)\/comments\?/);
    return [[]];
  });
  return { gh, queries, writes };
}

// Keep the discovery window from advancing, so only the queued or running job is processed.
function tickJob(gh, job, workflow = () => assert.fail('Unexpected BB workflow call')) {
  const state = { cursor: '9999-01-01T00:00:00Z', jobs: { [job.key]: job } };
  tick(gh, cfg, poll.login, state, { save() {}, workflow });
}

test('discovery blocks refinement for matching PRs in every state but implementation only for open PRs', () => {
  const issues = [snapshot(1), snapshot(2), snapshot(3), snapshot(4), snapshot(5, ready), snapshot(6, ready), snapshot(7, ready)];
  const { gh, queries } = fakeGitHub(issues, [
    pull(11, 'OPEN', { branch: 'factory/issue-1' }),
    pull(12, 'CLOSED', { branch: 'factory/issue-2' }),
    pull(13, 'MERGED', { refs: [closingRef(3, 'Example/Example'), closingRef(6)] }),
    pull(14, 'OPEN', { branch: 'factory/issue-40', refs: [closingRef(4, 'other/example')] }),
    pull(15, 'OPEN', { refs: [closingRef(5)] }),
    pull(16, 'CLOSED', { refs: [closingRef(7)] }),
  ]);
  assert.deepEqual(discover(gh, poll).map(({ flow, number }) => [flow, number]), [
    ['refinement', 4], ['implementation', 6], ['implementation', 7],
  ]);
  assert.deepEqual(queries, ['OPEN', '[OPEN, CLOSED, MERGED]']);
});

test('discovery does not infer a missing PR from an incomplete lookup', () => {
  const issues = [snapshot(1)];
  const prs = [pull(10, 'CLOSED', { moreRefs: true })];
  assert.throws(() => discover(fakeGitHub(issues, prs).gh, poll), /closing references/);
  assert.throws(() => discover(fakeGitHub(issues, [], { incomplete: true }).gh, poll), /incomplete PR list/);
});

test('a matching PR opened after queueing stops refinement before dispatch', () => {
  const prs = [];
  const { gh, queries, writes } = fakeGitHub([snapshot(1)], prs);
  const [job] = discover(gh, poll);
  job.status = 'queued';
  prs.push(pull(10, 'CLOSED', { branch: 'factory/issue-1' }));
  gh.comments = () => assert.fail('Stale job must stop before preparing a task');
  tickJob(gh, job);
  assert.equal(job.status, 'done');
  assert.match(job.message, /No longer eligible/);
  assert.equal(job.task, null);
  assert.deepEqual(queries, ['[OPEN, CLOSED, MERGED]', '[OPEN, CLOSED, MERGED]']);
  assert.deepEqual(writes, []);
});

for (const [decision, prState] of [['questions', 'OPEN'], ['ready', 'MERGED']]) {
  test(`a PR opened during refinement prevents publishing a ${decision} result`, () => {
    const item = snapshot(1);
    const prs = [];
    const { gh, queries, writes } = fakeGitHub([item], prs);
    const [job] = discover(gh, poll);
    const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);
    Object.assign(job, {
      status: 'running', runId: 'test-run',
      prepared: { subject: { title: item.title, bodyHash: hash(item.body), discussion: hash('[]') } },
    });
    prs.push(pull(10, prState, { refs: [closingRef(1)] }));
    tickJob(gh, job, (args) => {
      assert.deepEqual(args, ['workflows', 'status', 'test-run', '--json']);
      return { status: 'succeeded', result: { decision, body: 'Can you clarify?' } };
    });
    assert.equal(job.status, 'done');
    assert.equal(job.message, 'Already has matching PR #10');
    assert.equal(job.result, undefined);
    assert.deepEqual(queries, ['[OPEN, CLOSED, MERGED]', '[OPEN, CLOSED, MERGED]']);
    assert.deepEqual(writes, []);
  });
}
