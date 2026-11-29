import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { commentFlow, issueFlow, marker, parseCommentCommand } from './core.mjs';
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

const closedPR = { ...pr, state: 'closed', labels: [] };
const route = (body, target, author = 'reviewer') =>
  commentFlow(parseCommentCommand({ body, user: { login: author } }, 'factory-bot', 'maintainer'), target);

test('legacy mentions keep case-insensitive matching, routing, and self filtering', () => {
  const command = '  @FACTORY-BOT SPEC-TO-ISSUES\nplease';
  assert.equal(route(comment.body, pr), 'pr-comments');
  assert.equal(route(comment.body, { ...pr, labels: [] }), null);
  assert.equal(route(comment.body, closedPR), null);
  assert.equal(route(command, closedPR), 'spec-to-issues');
  assert.equal(route(command, pr), 'pr-comments');
  assert.equal(route('@factory-bot  ', pr), 'pr-comments');
  assert.equal(route('@factory-bot2 spec-to-issues', closedPR), null);
  assert.equal(route('thanks @factory-bot spec-to-issues', closedPR), null);
  assert.equal(route(comment.body, pr, 'MAINTAINER'), null);
  assert.equal(route(command, closedPR, 'MAINTAINER'), null);
});

test('slash commands require an exact prefix, feedback text, and the right PR state', () => {
  const feedback = '\t\n/factory\u00a0please correct the typo';
  const conversion = '/factory\nSPEC-TO-ISSUES please';
  assert.equal(route(feedback, pr, 'MAINTAINER'), 'pr-comments');
  assert.equal(route(feedback, { ...pr, labels: [] }), null);
  assert.equal(route(feedback, closedPR), null);
  assert.equal(route(conversion, closedPR, 'MAINTAINER'), 'spec-to-issues');
  assert.equal(route(conversion, pr), null);
  assert.equal(route('/factory spec-to-issues-extra', pr), 'pr-comments');
  assert.equal(route('/factory spec-to-issues-extra', closedPR), null);
  for (const body of ['/factory', '/factory \n\t', '/factory-extra fix', 'thanks /factory fix', '/FACTORY fix']) {
    assert.equal(route(body, pr), null, body);
  }
  assert.equal(route(`${feedback}\n\n${marker('pr-comments:issue:21')}\n`, pr, 'MAINTAINER'), null);
  assert.equal(route(conversion, closedPR, null), null);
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

test('poll finds slash commands in both PR sources, including review-only PRs, without replay', () => {
  const cursor = '2026-01-01T12:01:00Z';
  const cutoff = '2026-01-01T12:02:00Z';
  const overlap = '2026-01-01T12:01:59Z';
  const later = '2026-01-01T12:03:00Z';
  const url = (kind, number) => `https://api.github.com/repos/example/example/${kind}/${number}`;
  const c = { user: { login: 'MAINTAINER' }, created_at: cursor };
  const feedback = '/factory please correct the typo';
  const conversion = '/factory spec-to-issues please';
  const generated = marker('pr-comments:issue:21');
  const conversation = [
    { ...c, id: 21, issue_url: url('issues', 3), body: feedback },
    { ...c, id: 22, issue_url: url('issues', 4), body: conversion, updated_at: overlap }, // Edited before first discovery.
    { ...c, id: 23, issue_url: url('issues', 7), body: feedback }, // Ordinary issue.
    { ...c, id: 24, issue_url: url('issues', 3), body: '@FACTORY-BOT fix' },
    { ...c, id: 25, issue_url: url('issues', 3), body: `${feedback}\n\n${generated}` },
    { ...c, id: 26, issue_url: url('issues', 3), body: feedback, created_at: '2026-01-01T12:00:59Z', updated_at: overlap },
    { ...c, id: 27, issue_url: url('issues', 3), body: feedback, created_at: cutoff },
  ];
  const reviews = [
    { ...c, id: 21, pull_request_url: url('pulls', 5), body: feedback },
    { ...c, id: 22, pull_request_url: url('pulls', 6), body: conversion },
    { ...c, id: 24, pull_request_url: url('pulls', 5), body: '@FACTORY-BOT fix' },
    { ...c, id: 25, pull_request_url: url('pulls', 6), body: `${conversion}\n\n${generated}` },
    { ...c, id: 26, pull_request_url: url('pulls', 5), body: '/factory-extra fix' },
    { ...c, id: 27, pull_request_url: url('pulls', 5), body: feedback, user: null },
    { ...c, id: 28, pull_request_url: url('pulls', 5), body: '@FACTORY-BOT fix', user: { login: 'reviewer' } },
    { ...c, id: 29, pull_request_url: url('pulls', 5), body: feedback, created_at: overlap },
  ];
  const fake = {
    pages(path) {
      if (path.startsWith('issues?')) return [];
      if (path.startsWith('issues/comments')) return conversation;
      assert.match(path, /^pulls\/comments/);
      return reviews;
    },
    // Review-only PRs 5 and 6 have their labels/state read here, not from PR details.
    issue: (number) => ({ 3: pr, 4: closedPR, 5: pr, 6: closedPR, 7: issue })[number],
  };
  const identity = { bot: 'factory-bot', login: 'maintainer' };
  const jobs = discover(fake, { ...identity, cursor, since: cursor, cutoff });
  assert.deepEqual(jobs.map(({ number, key }) => [number, key]), [
    [3, 'pr-comments:issue:21'], [5, 'pr-comments:review:21'],
    [4, 'spec-to-issues:issue:22'], [6, 'spec-to-issues:review:22'],
    [5, 'pr-comments:review:28'], [5, 'pr-comments:review:29'],
  ]);
  // Both API feeds can return the same comments during the next poll, including edits.
  Object.assign(reviews.at(-1), { body: '/factory revised feedback', updated_at: cutoff });
  const next = discover(fake, { ...identity, cursor: cutoff, since: overlap, cutoff: later });
  assert.deepEqual(next.map(({ key }) => key), ['pr-comments:issue:27']);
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
