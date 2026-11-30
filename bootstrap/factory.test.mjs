import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { commentFlow, issueFlow, marker, parseCommentCommand } from './core.mjs';
import { prepare, publish } from './factory.mjs';
import { discover, getSpecs, github } from './github.mjs';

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
    openPRs: () => [2], allPRs: () => [2], linkedPR: (number, linked) => linked.includes(number),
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

function commentJobFixture(flow, source) {
  const feedback = flow === 'pr-comments';
  const login = 'maintainer';
  const cfg = { repo: 'example/example', bot: login, defaultBranch: 'main', maxSteps: 1,
    guidance: { implementation: { default: '.factory/guidance/task.md' } }, checks: [['fake-ci']] };
  const job = { flow, source, number: 3, commentId: 21, key: `${flow}:${source}:21` };
  const start = '1'.repeat(40);
  const head = '2'.repeat(40);
  const pull = { number: job.number, state: feedback ? 'open' : 'closed', changed_files: 1,
    head: { ref: 'topic', sha: start, repo: { full_name: cfg.repo } }, base: { ref: 'main' } };
  const snapshot = { labels: tags('factory-managed') }; // Labels come from the issue, not the pull detail.
  const command = { body: feedback ? '/factory fix the typo' : '/factory spec-to-issues please', user: { login: 'MAINTAINER' } };
  const draft = { title: 'Add a feature', body: 'Implement the spec.' };
  const changes = [];
  const requests = [];
  const base = `repos/${cfg.repo}`;
  const commandPath = `${base}/${source === 'review' ? 'pulls' : 'issues'}/comments/${job.commentId}`;
  const permissionPath = `${base}/collaborators/${command.user.login}/permission`;
  const filesPath = `${base}/pulls/${job.number}/files?per_page=100`;
  const status = { id: 42, user: { login } };
  let permission = 'write';
  let tip = start;
  const gh = github(cfg.repo, (args, body) => {
    requests.push(args);
    switch (args.join(' ')) {
      case `api ${base}/pulls/3`: return structuredClone(pull);
      case `api ${base}/issues/3`: return structuredClone(snapshot);
      case `api ${commandPath}`: return structuredClone(command);
      case `api ${permissionPath}`: return { permission };
      case `api --paginate --slurp ${filesPath}`: return [[{ status: 'added', filename: 'spec.md', sha: 'blob' }]];
      case `api ${base}/git/blobs/blob`: return { encoding: 'base64', size: 4, content: 'c3BlYw==' };
      case `api --paginate --slurp ${base}/issues/3/comments?per_page=100`:
        return status.body ? [[structuredClone(status)]] : [[]];
      case `api --method POST ${base}/issues/3/comments --input -`:
        changes.push(['acknowledge', body]);
        Object.assign(status, body);
        return structuredClone(status);
      case `api ${base}/issues/comments/42`: return structuredClone(status);
      case `api --method PATCH ${base}/issues/comments/42 --input -`:
        changes.push(['update status', body]);
        return;
      case `api --paginate --slurp ${base}/issues?state=all&per_page=100`: return [[]];
      case `api --method POST ${base}/issues --input -`:
        changes.push(['create issue', body]);
        return { number: 99 };
      default: assert.fail(`Unexpected GitHub request: ${JSON.stringify(args)}`);
    }
  });
  const effects = {
    mkdtempSync(prefix) { changes.push(['job directory']); return `${prefix}Fixture`; },
    atomicJSON(path, task) { changes.push(['save task', structuredClone(task)]); },
    git(cwd, ...args) {
      const [verb, ...rest] = args[0] === '-c' ? args.slice(4) : args;
      changes.push([verb, rest]);
      if (verb === 'rev-parse') return tip;
      if (verb === 'diff') return 'src/main.js';
      assert.ok(['check-ref-format', 'clone', 'fetch', 'merge-base', 'status', 'cat-file', 'push'].includes(verb), verb);
      return '';
    },
    runChecks(task) { changes.push(['CI', task.checks]); },
  };
  return {
    job, command, pull, snapshot, start, head, draft, changes, requests, commandPath, permissionPath, filesPath,
    revokePermission: () => { permission = 'read'; },
    prepare: () => prepare(gh, cfg, login, job, effects),
    readyToPublish() {
      changes.length = 0;
      requests.length = 0;
      tip = head;
      job.result = feedback ? { status: 'ready' } : { issues: [draft] };
    },
    publish: () => publish(gh, cfg, login, job, effects),
  };
}

for (const flow of ['pr-comments', 'spec-to-issues']) {
  const feedback = flow === 'pr-comments';
  for (const [source, label] of [['issue', 'conversation'], ['review', 'inline review']]) {
    test(`${flow} prepare and publish gates for ${label} comments`, async (t) => {
      const markCommand = ({ command, job }) => { command.body += `\n\n${marker(job.key)}`; };
      const revokePermission = (fixture) => fixture.revokePermission();
      await t.test('prepares and publishes an authorized same-account slash command', () => {
        const f = commentJobFixture(flow, source);
        assert.match(f.prepare(), /^bootstrap\/\.factory-local\/jobs\/[^/]+\/task\.json$/);
        assert.equal(f.requests.some((args) => args.includes(f.commandPath)), true);
        assert.equal(f.requests.some((args) => args.includes(f.permissionPath)), true);
        const saved = f.changes.find(([effect]) => effect === 'save task')?.[1];
        assert.deepEqual(saved?.comment, f.command);
        const acknowledgements = f.changes.filter(([effect]) => effect === 'acknowledge');
        if (feedback) {
          assert.deepEqual(acknowledgements, [['acknowledge', { body: `Factory is handling this feedback.\n\n${marker(f.job.key)}` }]]);
          assert.equal(saved.start, f.start);
          assert.equal(saved.branch, 'topic');
        } else {
          assert.deepEqual(acknowledgements, []);
          assert.deepEqual(saved.addedMarkdown, [{ path: 'spec.md', text: 'spec' }]);
        }
        f.readyToPublish();
        if (feedback) {
          assert.equal(f.publish(), f.head);
          assert.deepEqual(f.changes.filter(([effect]) => ['CI', 'push', 'update status', 'create issue'].includes(effect)), [
            ['CI', [['fake-ci']]],
            ['push', [`--force-with-lease=refs/heads/topic:${f.start}`, 'https://github.com/example/example.git', `${f.head}:refs/heads/topic`]],
            ['update status', { body: `Factory applied this feedback in ${f.head.slice(0, 12)}. Local CI passed.\n\n${marker(f.job.key)}` }],
          ]);
        } else {
          assert.equal(f.publish(), 'Issues: #99');
          assert.equal(f.job.specConverted, true);
          assert.deepEqual(f.changes, [['create issue', {
            title: f.draft.title, body: `${f.draft.body}\n\nSource: #3\n\n${marker('spec-pr-3:1')}`, labels: ['factory-managed'],
          }]]);
        }
        assert.equal(f.requests.some((args) => args.includes(f.commandPath)), true);
        assert.equal(f.requests.some((args) => args.includes(f.permissionPath)), true);
      });

      for (const [reason, change] of [['below-write permission', revokePermission], ['a Factory marker', markCommand]]) {
        await t.test(`rejects ${reason} before preparing`, () => {
          const f = commentJobFixture(flow, source);
          change(f);
          assert.equal(f.prepare(), null);
          assert.equal(f.job.prepared, undefined);
          assert.deepEqual(f.changes, []);
          assert.equal(f.requests.some((args) => args.includes(f.filesPath)), false);
        });
      }

      for (const [reason, change] of [
        ['permission is revoked', revokePermission],
        ['the command gains a Factory marker', markCommand],
        ['the command body changes', ({ command }) => { command.body += ' edited'; }], // Still routes to the same flow.
        ['the PR becomes ineligible', ({ pull, snapshot }) => {
          if (feedback) snapshot.labels = [];
          else pull.state = 'open';
        }],
      ]) {
        await t.test(`does not publish after ${reason}`, () => {
          const f = commentJobFixture(flow, source);
          assert.ok(f.prepare());
          f.readyToPublish();
          change(f);
          if (feedback) assert.throws(f.publish, /The command, PR state, or PR branches changed/);
          else {
            assert.equal(f.publish(), 'Command or PR state changed');
            assert.equal(f.job.specConverted, undefined);
          }
          assert.deepEqual(f.changes, []);
        });
      }
    });
  }
}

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
