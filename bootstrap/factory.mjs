import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { bbJSON, command, commentFlow, flows, ghJSON, git, issueFlow, labels, marker, parseCommentCommand, runChecks } from './core.mjs';
import { blockedLabel, checkImplementationDependencies, discover, getSpecs, getSubmittedReviews, github, issueBranch, removeLabel } from './github.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = join(root, 'bootstrap', '.factory-local');
const stateFile = join(local, 'state.json');
const readJSON = (file) => JSON.parse(readFileSync(file, 'utf8'));
const relativePath = (file) => relative(root, file).split(sep).join('/');
const stamp = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const hash = (key) => createHash('sha256').update(key).digest('hex').slice(0, 16);
const terminal = new Set(['done', 'failed']);
const jobs = (state) => Object.values(state.jobs);
const discussion = (comments, login) => hash(JSON.stringify(comments.filter((c) => c.user?.login?.toLowerCase() !== login.toLowerCase()).map((c) => [c.id, c.body])));
const remoteURL = (cfg) => `https://github.com/${cfg.repo}.git`;
const githubGit = (git, cwd, ...args) => git(cwd, '-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', ...args);

function atomicJSON(file, data) {
  writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  renameSync(`${file}.tmp`, file);
}

function controlPath(path) {
  if (typeof path !== 'string' || isAbsolute(path) || path.split(/[\\/]/).includes('..')) throw new Error(`Expected a repository-relative guidance path: ${path}`);
  const target = join(root, path);
  if (!existsSync(target)) throw new Error(`Missing guidance file: ${path}`);
  return relativePath(target);
}

function configuration(path) {
  const cfg = readJSON(resolve(path));
  if (typeof cfg.repo !== 'string' || !/^[\w-]+\/[\w.-]+$/.test(cfg.repo)) throw new Error('config.repo must be a GitHub OWNER/REPO');
  if (cfg.bot !== undefined && (typeof cfg.bot !== 'string' || !/^[\w-]+(?:\[bot\])?$/.test(cfg.bot))) throw new Error('config.bot must be a GitHub handle without @');
  const list = cfg.checks;
  if (!Array.isArray(list) || !list.length || list.some((argv) => !Array.isArray(argv) || !argv.length || argv.some((s) => typeof s !== 'string' || !s || s.includes('\0')))) {
    throw new Error('config.checks must contain local CI commands as nonempty argv arrays');
  }
  cfg.maxSteps ??= 6;
  cfg.intervalSeconds ??= 60;
  if (!Number.isInteger(cfg.maxSteps) || cfg.maxSteps < 1 || cfg.maxSteps > 12) throw new Error('config.maxSteps must be 1–12');
  if (!Number.isInteger(cfg.intervalSeconds) || cfg.intervalSeconds < 15) throw new Error('config.intervalSeconds must be at least 15');
  const guide = cfg.guidance ?? {};
  cfg.guidance = {
    clearIssue: controlPath(guide.clearIssue), questions: controlPath(guide.questions),
    specToIssues: controlPath(guide.specToIssues), issueTemplate: controlPath(guide.issueTemplate),
    pullRequest: controlPath(guide.pullRequest),
    implementation: Object.fromEntries(Object.entries(guide.implementation ?? {}).map(([type, path]) => [type.toLowerCase(), controlPath(path)])),
  };
  if (!cfg.guidance.implementation.default) throw new Error('Set guidance.implementation.default');
  return cfg;
}

function checkedCommandMessage(gh, job, pr, cfg, login) {
  const message = gh.getCommandMessage(job);
  if (!message || commentFlow(parseCommentCommand(message, cfg.bot, login), pr) !== job.flow) return null;
  return gh.canCommand(message.user.login) ? message : null;
}

const jobEffects = { atomicJSON, git, mkdtempSync, runChecks };
const deferImplementation = Symbol('defer implementation until rediscovery');

export function prepare(gh, cfg, login, job, { atomicJSON, git, mkdtempSync } = jobEffects) {
  const { flow, number, key } = job;
  const task = { flow, number, repo: cfg.repo, guidance: cfg.guidance, maxSteps: cfg.maxSteps };
  const workflowArgs = { maxSteps: cfg.maxSteps };
  let sourceIssueNumber;
  let sourceIssue;
  if (job.commentId) {
    const pr = gh.pr(number);
    // REST pull detail may not include labels on every API version.
    const item = gh.issue(number);
    const comment = checkedCommandMessage(gh, job, { ...pr, labels: item.labels }, cfg, login);
    if (!comment) return null;
    task.pr = pr;
    task.comment = comment;
    if (flow === 'spec-to-issues') {
      task.addedMarkdown = getSpecs(gh, pr);
      if (!task.addedMarkdown.length) return null;
      if (JSON.stringify(task.addedMarkdown).length > 512 * 1024) throw new Error('Added Markdown exceeds the 512 KiB spec input limit');
    } else {
      if (pr.head.repo?.full_name?.toLowerCase() !== cfg.repo.toLowerCase() || pr.head.ref === pr.base.ref || pr.head.ref === cfg.defaultBranch) {
        throw new Error('Cannot automate feedback on a fork, base branch, or default branch');
      }
      sourceIssueNumber = /^factory\/issue-([1-9]\d*)$/.exec(pr.head.ref)?.[1];
      if (sourceIssueNumber) sourceIssue = gh.findIssue(sourceIssueNumber);
      const note = 'Factory is handling this feedback.';
      const status = gh.statusComment(number, login, key, note);
      job.statusCommentId = status.id;
      if (!status.body?.startsWith(note)) feedbackStatus(gh, job, login, note);
      task.conversation = gh.comments(number);
      task.reviews = getSubmittedReviews(gh, number);
      if (job.reviewId != null) {
        const selected = task.reviews.find(({ id }) => id === job.reviewId);
        if (!selected) throw new Error(`Selected review ${job.reviewId} is missing from submitted review context`);
        if (job.source === 'review' && !selected.comments.some(({ id }) => id === job.commentId)) {
          throw new Error(`Triggering inline comment ${job.commentId} is missing from selected review ${job.reviewId}`);
        }
        task.selectedReviewId = selected.id;
      }
    }
  } else {
    const issue = gh.issue(number);
    if (issue.updated_at !== job.revision || issueFlow(issue) !== flow) return null;
    if (flow === 'refinement' ? gh.linkedPR(number, gh.allPRs()) : gh.linkedPR(number)) return null;
    if (flow === 'implementation' && checkImplementationDependencies(gh, issue, true) !== 'ready') return deferImplementation;
    task.issue = sourceIssue = issue;
    task.conversation = gh.comments(number);
  }
  const dir = mkdtempSync(join(local, 'jobs', `${hash(key)}-`));
  if (flow === 'implementation' || flow === 'pr-comments') {
    const feedback = flow === 'pr-comments';
    const issueLabels = [...labels(sourceIssue ?? {})];
    const type = (sourceIssue?.type?.name ?? issueLabels.find((label) => /^type:/i.test(label))?.slice(5).trim() ??
      issueLabels.find((label) => label.toLowerCase() !== 'default' && Object.hasOwn(cfg.guidance.implementation, label.toLowerCase())))?.toLowerCase();
    task.implementationGuide = cfg.guidance.implementation[type ?? 'default'] ?? cfg.guidance.implementation.default;
    if (type === undefined || type === 'task') workflowArgs.workType = 'task';
    else if (type === 'spec') workflowArgs.workType = 'spec';
    task.base = feedback ? task.pr.base.ref : cfg.defaultBranch;
    task.branch = feedback ? task.pr.head.ref : issueBranch(number);
    const startBranch = feedback ? task.branch : task.base;
    git(root, 'check-ref-format', `refs/heads/${startBranch}`);
    const checkout = join(dir, 'checkout');
    githubGit(git, root, 'clone', '--single-branch', '--branch', startBranch, remoteURL(cfg), checkout);
    task.checkout = relativePath(checkout);
    task.start = git(checkout, 'rev-parse', 'HEAD');
    if (feedback && task.start !== task.pr.head.sha) throw new Error('PR head moved during checkout; retry against the latest head');
    if (feedback) {
      git(root, 'check-ref-format', `refs/heads/${task.base}`);
      githubGit(git, checkout, 'fetch', '--no-tags', remoteURL(cfg), `refs/heads/${task.base}:refs/remotes/origin/${task.base}`);
    } else git(checkout, 'switch', '-c', task.branch);
    task.planFile = `.factory/plans/${!feedback ? `issue-${number}` : sourceIssueNumber ? `issue-${sourceIssueNumber}` : `pr-${number}`}.md`;
    task.checks = cfg.checks;
  }
  const path = join(dir, 'task.json');
  atomicJSON(path, task);
  job.prepared = { checkout: task.checkout, start: task.start, planFile: task.planFile, branch: task.branch, base: task.base,
    commentBodyHash: task.comment && hash(task.comment.body),
    subject: task.issue && { title: task.issue.title, bodyHash: hash(task.issue.body ?? ''), discussion: discussion(task.conversation, login) } };
  return { task: relativePath(path), ...workflowArgs };
}

function feedbackStatus(gh, job, login, message) {
  const id = job.statusCommentId;
  if (!id) return;
  const tag = marker(job.key);
  const comment = gh.getComment('issue', id);
  if (comment.user?.login?.toLowerCase() !== login.toLowerCase() || !comment.body?.split(/\r?\n/).includes(tag)) {
    throw new Error(`Refusing to edit an unrelated status comment: ${id}`);
  }
  gh.editComment(id, `${message}\n\n${tag}`);
}

function verifyAndPush(task, currentRemoteSHA, cfg, { git, runChecks }) {
  const cwd = join(root, task.checkout);
  const head = git(cwd, 'rev-parse', 'HEAD');
  if (head === task.start) throw new Error('No implementation commits were made');
  git(cwd, 'merge-base', '--is-ancestor', task.start, head);
  if (git(cwd, 'status', '--porcelain')) throw new Error('Implementation checkout is not clean');
  git(cwd, 'cat-file', '-e', `${head}:${task.planFile}`);
  if (!git(cwd, 'diff', '--name-only', task.start, head, '--', '.', `:(exclude)${task.planFile}`)) throw new Error('Only the plan changed');
  runChecks({ checkout: cwd, checks: cfg.checks });
  if (git(cwd, 'status', '--porcelain') || git(cwd, 'rev-parse', 'HEAD') !== head) throw new Error('Local CI changed the checkout');
  if (currentRemoteSHA === head) return head; // Saved publication was interrupted after pushing.
  if (currentRemoteSHA && currentRemoteSHA !== task.start) throw new Error('Remote head changed after preparation');
  const ref = `refs/heads/${task.branch}`;
  if (!/^[a-f\d]{40}$/.test(head) || (currentRemoteSHA && !/^[a-f\d]{40}$/.test(currentRemoteSHA))) throw new Error('Invalid git object ID');
  // Require the exact known old tip (or absent ref); ancestry above disallows rewrites.
  githubGit(git, cwd, 'push', `--force-with-lease=${ref}:${currentRemoteSHA ?? ''}`, remoteURL(cfg), `${head}:${ref}`);
  return head;
}

export function publish(gh, cfg, login, job, effects = jobEffects) {
  const { number, flow, key, result } = job;
  const task = job.prepared;
  if (flow === 'refinement') {
    const issue = gh.issue(number);
    if (issueFlow(issue) !== flow || issue.title !== task.subject.title || hash(issue.body ?? '') !== task.subject.bodyHash ||
        discussion(gh.comments(number), login) !== task.subject.discussion) return 'Issue or discussion changed';
    const previous = gh.linkedPR(number, gh.allPRs());
    if (previous) return `Already has matching PR #${previous.number}`;
    if (result.decision === 'questions') {
      gh.statusComment(number, login, key, result.body);
      gh.addLabel(number, 'pending-questions');
    } else if (result.decision === 'ready') gh.addLabel(number, 'ready-for-implementation');
    else throw new Error('Missing refinement decision');
    return result.decision;
  }
  if (flow === 'spec-to-issues') {
    const comment = checkedCommandMessage(gh, job, gh.pr(number), cfg, login);
    if (!comment || hash(comment.body) !== task.commentBodyHash) return 'Command or PR state changed';
    if (result.issues.length === 0) return 'No new spec found';
    const allIssues = gh.pages('issues?state=all&per_page=100').filter((i) => !i.pull_request && i.user?.login?.toLowerCase() === login.toLowerCase());
    const created = [];
    for (const [i, draft] of result.issues.entries()) {
      const tag = marker(`spec-pr-${number}:${i + 1}`);
      const previous = allIssues.find((issue) => issue.body?.split(/\r?\n/).includes(tag));
      const issue = previous ?? gh.write('POST', 'issues', {
        title: draft.title, body: `${draft.body}\n\nSource: #${number}\n\n${tag}`,
        labels: ['factory-managed'],
      });
      created.push(issue.number);
    }
    job.specConverted = true;
    return `Issues: ${created.map((n) => '#' + n).join(', ')}`;
  }
  if (result.status !== 'ready') throw new Error(result.summary);
  if (flow === 'pr-comments') {
    const pr = gh.pr(number);
    const item = gh.issue(number);
    const comment = checkedCommandMessage(gh, job, { ...pr, labels: item.labels }, cfg, login);
    if (!comment || hash(comment.body) !== task.commentBodyHash || pr.head.ref !== task.branch || pr.base.ref !== task.base ||
        pr.head.ref === cfg.defaultBranch || pr.head.repo?.full_name?.toLowerCase() !== cfg.repo.toLowerCase()) {
      throw new Error('The command, PR state, or PR branches changed');
    }
    const head = verifyAndPush(task, pr.head.sha, cfg, effects);
    feedbackStatus(gh, job, login, `Factory applied this feedback in ${head.slice(0, 12)}. Local CI passed.`);
    return head;
  }
  const issue = gh.issue(number);
  if (issueFlow(issue) !== flow) return 'Issue closed or was relabeled';
  const tag = marker(`implementation-${number}`);
  const previous = gh.linkedPR(number);
  if (previous) {
    const pr = gh.pr(previous.number);
    if (!pr.body?.split(/\r?\n/).includes(tag) || pr.user?.login?.toLowerCase() !== login.toLowerCase()) return `Already has open PR #${pr.number}`;
    gh.addLabel(pr.number, 'factory-managed');
    removeLabel(gh, number, issue, 'ready-for-implementation');
    return pr.html_url;
  }
  if (issue.title !== task.subject.title || hash(issue.body ?? '') !== task.subject.bodyHash ||
      discussion(gh.comments(number), login) !== task.subject.discussion) return 'Issue or discussion changed';
  const checkout = join(root, task.checkout);
  const ref = `refs/heads/${task.branch}`;
  const existing = githubGit(effects.git, checkout, 'ls-remote', remoteURL(cfg), ref).split(/\s+/)[0] || null;
  if (existing && existing !== effects.git(checkout, 'rev-parse', 'HEAD')) throw new Error('Factory issue branch already exists with a different tip');
  verifyAndPush(task, existing, cfg, effects);
  const pr = gh.write('POST', 'pulls', { head: task.branch, base: task.base, title: result.title, body: `${result.body}\n\nCloses #${number}\n\n${tag}` });
  gh.addLabel(pr.number, 'factory-managed');
  removeLabel(gh, number, issue, 'ready-for-implementation');
  return pr.html_url;
}

function fail(gh, login, job, error) {
  job.status = 'failed';
  job.message = String(error.message ?? error).slice(0, 1200);
  try { feedbackStatus(gh, job, login, 'Factory could not apply this feedback. See the Factory poll log for details.'); }
  catch (statusError) { console.error(`Could not update PR status: ${statusError.message}`); }
  console.error(`${job.key}: ${job.message}`);
}

function readRunRecord(runId) {
  const history = command(process.env.BB_CLI || 'bb', ['workflows', 'history', runId, '--cursor', '0', '--limit', '1'], { cwd: root, bb: true });
  const record = JSON.parse(history.split('\n')[0]);
  if (record.type !== 'run' || record.id !== runId) throw new Error('Invalid BB run record');
  return record;
}

export function tick(gh, cfg, login, state, {
  save = () => atomicJSON(stateFile, state), workflow = (args) => bbJSON(args, root), prepareEffects = jobEffects,
} = {}) {
  const dispatching = jobs(state).find((job) => job.status === 'dispatching');
  if (dispatching) throw new Error(`Launch outcome is unknown for ${dispatching.key}. Check BB and use --adopt or --retry (see README).`);
  const active = jobs(state).find((job) => ['running', 'publishing'].includes(job.status));
  if (active?.status === 'running') {
    const status = workflow(['workflows', 'status', active.runId, '--json']);
    if (status.status === 'succeeded') {
      const result = status.resultOmitted ? readRunRecord(active.runId).result : status.result;
      if (!result || typeof result !== 'object') throw new Error('Missing BB workflow result');
      active.result = result;
      active.status = 'publishing';
      save();
    } else if (['failed', 'cancelled'].includes(status.status)) {
      fail(gh, login, active, status.error ?? status.status);
      save();
    } else if (!['running', 'queued'].includes(status.status)) throw new Error(`Unexpected BB workflow status: ${status.status}`);
  }
  if (active?.status === 'publishing') {
    try { active.message = publish(gh, cfg, login, active); active.status = 'done'; console.log(`${active.key}: ${active.message}`); }
    catch (error) { fail(gh, login, active, error); }
    if (active.status === 'done') delete active.result;
    save();
  }

  // One second of API overlap for the inclusive boundary; a delay lets GitHub index comments.
  const cutoff = stamp(Date.now() - 30_000);
  const since = stamp(Date.parse(state.cursor) - 1000);
  if (cutoff > state.cursor) {
    for (const job of discover(gh, { bot: cfg.bot, login, cutoff, since, cursor: state.cursor, apply: true })) {
      state.jobs[job.key] ??= { ...job, status: 'queued' };
    }
    state.cursor = cutoff;
    save();
  }
  if (active && !terminal.has(active.status)) return;
  for (const job of jobs(state).filter((j) => j.status === 'queued')) {
    if (job.flow === 'spec-to-issues') {
      const previous = jobs(state).find((j) => j !== job && j.flow === job.flow && j.number === job.number &&
        (j.specConverted || j.status === 'failed' && j.result?.issues?.length));
      if (previous) {
        job.status = 'done';
        job.message = `Already covered by ${previous.key}; retry that job if needed`;
        save();
        return;
      }
    }
    let args;
    try { args = prepare(gh, cfg, login, job, prepareEffects); }
    catch (error) {
      fail(gh, login, job, error);
      save();
      return;
    }
    if (args === deferImplementation) {
      // Discovery scans all eligible issues, so it can recreate even the same key once clear.
      delete state.jobs[job.key];
      save();
      continue;
    }
    job.task = args?.task ?? null;
    if (!args) { job.status = 'done'; job.message = 'No longer eligible or no added Markdown'; save(); return; }
    job.status = 'dispatching';
    save();
    const run = workflow(['workflows', 'run', '--file', `bootstrap/workflows/${job.flow}.js`, '--args', JSON.stringify(args), '--json']);
    if (!run.runId) throw new Error('BB did not return a workflow run ID');
    job.runId = run.runId;
    job.status = 'running';
    save();
    console.log(`${job.key}: ${job.runId}`);
    return;
  }
}

async function main() {
  const { values: opt } = parseArgs({ options: {
    config: { type: 'string', default: join(root, '.factory', 'config.json') },
    apply: { type: 'boolean' }, watch: { type: 'boolean' }, validate: { type: 'boolean' },
    retry: { type: 'string' }, adopt: { type: 'string' },
  } });
  if (opt.validate) {
    for (const flow of flows) {
      const validation = bbJSON(['workflows', 'validate', '--file', `bootstrap/workflows/${flow}.js`, '--json'], root);
      if (validation.valid === false) throw new Error(JSON.stringify(validation));
      console.log(`Validated ${flow}`);
    }
    return;
  }
  const cfg = configuration(opt.config);
  const account = ghJSON(['api', 'user']);
  const login = account?.login;
  if (!login) throw new Error('gh must authenticate as an account that can author issues and PRs');
  cfg.bot ??= login;
  const repository = ghJSON(['api', `repos/${cfg.repo}`]);
  cfg.defaultBranch = repository.default_branch;
  const gh = github(cfg.repo);
  if (!opt.apply) {
    if (opt.watch || opt.retry || opt.adopt) throw new Error('--watch, --retry and --adopt require --apply');
    const cutoff = stamp(Date.now() + 1000);
    const cursor = stamp(Date.now() - 5 * 60_000);
    console.log(JSON.stringify(discover(gh, { bot: cfg.bot, login, cursor, since: cursor, cutoff }), null, 2));
    return;
  }
  if (!process.env.BB_THREAD_ID) throw new Error('Run --apply from a persistent BB project thread');
  const repoLabels = labels({ labels: gh.pages('labels?per_page=100') });
  for (const label of ['factory-managed', 'pending-questions', 'ready-for-implementation', blockedLabel]) {
    if (!repoLabels.has(label)) throw new Error(`Create the repository label ${label} before applying`);
  }
  mkdirSync(join(local, 'jobs'), { recursive: true });
  const lock = join(local, 'poll.lock');
  const fd = openSync(lock, 'wx', 0o600);
  writeFileSync(fd, `${process.pid}\n`);
  try {
    const identity = `${cfg.repo.toLowerCase()}@${login.toLowerCase()}#${process.env.BB_THREAD_ID}`;
    const state = existsSync(stateFile) ? readJSON(stateFile) : { version: 1, identity, cursor: stamp(Date.now()), jobs: {} };
    if (state.version !== 1 || state.identity !== identity) throw new Error('State belongs to another repository, bot, or BB origin thread');
    atomicJSON(stateFile, state);
    if (opt.adopt && !opt.retry) throw new Error('--adopt RUN_ID requires --retry JOB_KEY');
    if (opt.retry) {
      const job = state.jobs[opt.retry];
      if (!job || !['failed', 'dispatching'].includes(job.status)) throw new Error('Expected a failed or dispatching job key');
      if (jobs(state).some((j) => j !== job && ['running', 'dispatching', 'publishing'].includes(j.status))) throw new Error('Wait for the active job before recovering another');
      if (opt.adopt) {
        const run = readRunRecord(opt.adopt);
        if (!job.task || run.args?.task !== job.task || run.name !== job.flow || run.originThreadId !== process.env.BB_THREAD_ID) throw new Error('Run does not match this job’s task, flow, and origin');
        job.runId = run.id;
        job.status = 'running';
      } else {
        job.status = job.result && !['blocked', 'exhausted'].includes(job.result.status) ? 'publishing' : 'queued';
        if (job.status === 'queued') {
          if (!job.commentId) job.revision = gh.issue(job.number).updated_at;
          delete job.result;
        }
      }
      atomicJSON(stateFile, state);
    }
    let stopped = false;
    const signal = new AbortController();
    const stop = () => { stopped = true; signal.abort(); };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    do {
      try { tick(gh, cfg, login, state); }
      catch (error) { if (!opt.watch) throw error; console.error(error.message); }
      if (opt.watch && !stopped) await delay(cfg.intervalSeconds * 1000, undefined, { signal: signal.signal }).catch((e) => { if (e.name !== 'AbortError') throw e; });
    } while (opt.watch && !stopped);
  } finally {
    closeSync(fd);
    unlinkSync(lock);
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
