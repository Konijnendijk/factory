import { ghJSON, issueFlow, commentFlow, labels, marker, parseCommentCommand } from './core.mjs';
import { parseDependencies } from './dependencies.mjs';

// Query linked issues rather than guessing from arbitrary #mentions in a PR body.
const prQuery = (states) => `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: ${states}, first: 100, after: $endCursor) {
      nodes { number headRefName closingIssuesReferences(first: 100) {
        nodes { number repository { nameWithOwner } } pageInfo { hasNextPage }
      } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;
const openPRQuery = prQuery('OPEN');
const allPRQuery = prQuery('[OPEN, CLOSED, MERGED]');
const validId = (id) => Number.isSafeInteger(id) && id > 0;
// ghJSON reports HTTP failures via gh's stderr. Match only a confirmed 404.
const isNotFound = (error) => /^gh exited \d+: gh: [^\r\n]* \(HTTP 404\)$/.test(error?.message);
const reviewSubmissionTime = ({ state, submitted_at }) =>
  state !== 'PENDING' && typeof submitted_at === 'string' ? Date.parse(submitted_at) : NaN;

export function github(repo, request = ghJSON) {
  const [owner, name] = repo.split('/');
  const base = `repos/${repo}/`;
  const api = (path) => request(['api', base + path]);
  const pages = (path) => request(['api', '--paginate', '--slurp', base + path]).flat();
  const write = (method, path, body) => request(['api', '--method', method, base + path, ...(body === undefined ? [] : ['--input', '-'])], body);
  const openPRs = () => request(['api', 'graphql', '--paginate', '--slurp', '-f', `query=${openPRQuery}`, '-f', `owner=${owner}`, '-f', `name=${name}`])
    .flatMap(({ data }) => data.repository.pullRequests.nodes);
  const linkedPR = (number, prs = openPRs()) => {
    const match = prs.find((pr) => pr.headRefName === issueBranch(number) ||
      pr.closingIssuesReferences.nodes.some((ref) => ref.number === number && ref.repository.nameWithOwner.toLowerCase() === repo.toLowerCase()));
    if (!match && prs.some((pr) => pr.closingIssuesReferences.pageInfo.hasNextPage)) {
      throw new Error('A PR has more than 100 closing references; cannot safely rule out a match');
    }
    return match;
  };
  // Refinement must verify the full PR history before concluding that there is no match.
  const allPRs = () => {
    const response = request(['api', 'graphql', '--paginate', '--slurp', '-f', `query=${allPRQuery}`, '-f', `owner=${owner}`, '-f', `name=${name}`]);
    const connections = response.map(({ data, errors }) => {
      if (errors?.length) throw new Error('GitHub returned errors while listing PRs');
      return data.repository.pullRequests;
    });
    if (connections.at(-1)?.pageInfo.hasNextPage !== false) throw new Error('GitHub returned an incomplete PR list');
    return connections.flatMap(({ nodes }) => nodes);
  };
  const issue = (number) => api(`issues/${number}`);
  const findIssue = (number) => {
    try {
      const item = issue(number);
      return item.pull_request ? null : item;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  };
  const pr = (number) => api(`pulls/${number}`);
  const openDependencies = (body) => parseDependencies(body, repo).flatMap(({ number, pullOnly }) => {
    // The issues endpoint covers the shared issue/PR number space and reports open/closed for both.
    let item;
    try {
      item = issue(number);
    } catch (error) {
      if (isNotFound(error)) return [];
      throw error;
    }
    if (item?.state !== 'open' && item?.state !== 'closed') {
      throw new Error(`GitHub returned an invalid state for dependency #${number}`);
    }
    return item.state === 'open' && (!pullOnly || item.pull_request) ? [number] : [];
  });
  const comments = (number) => pages(`issues/${number}/comments?per_page=100`);
  const addLabel = (number, label) => write('POST', `issues/${number}/labels`, { labels: [label] });
  const editComment = (id, body) => write('PATCH', `issues/comments/${id}`, { body });
  const permission = (login) => api(`collaborators/${encodeURIComponent(login)}/permission`).permission;
  const canCommand = (login) => ['admin', 'maintain', 'write'].includes(permission(login));
  const getComment = (source, id) => {
    // Review summaries have their own PR-scoped endpoint, not an issue comment ID.
    if (source !== 'issue' && source !== 'review') throw new Error(`Unsupported comment source: ${source}`);
    return api(`${source === 'review' ? 'pulls' : 'issues'}/comments/${id}`);
  };
  const getCommandMessage = ({ number, source, commentId, reviewId }) => {
    // Legacy queued jobs don't have a review ID, even for linked inline comments.
    if (source !== 'review-summary' && reviewId == null) return getComment(source, commentId);
    if (!validId(number) || !validId(reviewId) || !validId(commentId)) return null;
    const pullURL = `https://api.github.com/${base}pulls/${number}`.toLowerCase();
    const samePull = (url) => typeof url === 'string' && url.toLowerCase() === pullURL;
    try {
      let inline;
      if (source === 'review') {
        inline = getComment(source, commentId);
        if (inline?.id !== commentId || inline.pull_request_review_id !== reviewId || !samePull(inline.pull_request_url)) return null;
      } else if (source !== 'review-summary' || commentId !== reviewId) return null;
      const review = api(`pulls/${number}/reviews/${reviewId}`);
      if (review?.id !== reviewId || !Number.isFinite(reviewSubmissionTime(review)) ||
          (review.pull_request_url != null && !samePull(review.pull_request_url))) return null;
      return inline ?? review;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  };
  const statusComment = (number, login, key, text) => {
    const tag = marker(key);
    const existing = comments(number).find((c) => c.user?.login?.toLowerCase() === login.toLowerCase() && c.body?.split(/\r?\n/).includes(tag));
    const body = `${text}\n\n${tag}`;
    return existing ?? write('POST', `issues/${number}/comments`, { body });
  };
  return { api, pages, issue, findIssue, pr, openDependencies, linkedPR, openPRs, allPRs, comments, getComment, getCommandMessage, canCommand, statusComment, editComment, addLabel, write };
}

export const issueBranch = (number) => `factory/issue-${number}`;

function discoverReviewCommands(gh, route, inWindow) {
  const jobs = [];
  const seen = new Set();
  // The comment feeds cannot identify PRs with a summary-only review. List PRs
  // independently, including closed PRs that can request spec conversion.
  for (const pr of gh.pages('pulls?state=all&per_page=100')) {
    if (pr.state !== 'closed' && (pr.state !== 'open' || !labels(pr).has('factory-managed'))) continue;
    const number = pr.number;
    const eligibleFlow = (message) => {
      const flow = route(message, pr);
      return flow && gh.canCommand(message.user.login) ? flow : null;
    };
    for (const review of gh.pages(`pulls/${number}/reviews?per_page=100`)) {
      const reviewId = review.id;
      const time = reviewSubmissionTime(review);
      if (!validId(reviewId) || !inWindow(time)) continue;
      const key = `pr-review:${number}:${reviewId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const flow = eligibleFlow(review);
      if (flow) {
        jobs.push({ time, job: { flow, number, reviewId, commentId: reviewId, source: 'review-summary', key } });
        continue;
      }
      // Look up comments by review ID: draft inline comments may predate the polling window.
      const inline = gh.pages(`pulls/${number}/reviews/${reviewId}/comments?per_page=100`);
      for (const comment of inline.sort((a, b) => a.id - b.id)) {
        const flow = eligibleFlow(comment);
        if (!flow) continue;
        jobs.push({ time, job: { flow, number, reviewId, commentId: comment.id, source: 'review', key } });
        break;
      }
    }
  }
  return jobs;
}

export const blockedLabel = 'blocked';

// A cleared label is a write to the issue. The caller must not use that snapshot to dispatch.
export function checkImplementationDependencies(gh, issue, apply) {
  const waiting = gh.openDependencies(issue.body).length > 0;
  const marked = labels(issue).has(blockedLabel);
  if (apply && waiting && !marked) gh.addLabel(issue.number, blockedLabel);
  if (apply && !waiting && marked) {
    removeLabel(gh, issue.number, issue, blockedLabel);
    return 'refresh';
  }
  return waiting ? 'waiting' : 'ready';
}

export function discover(gh, { bot, login, cursor, since, cutoff, apply = false }) {
  const issues = gh.pages('issues?state=open&per_page=100').map((issue) => ({ issue, flow: issueFlow(issue) }));
  const open = issues.some(({ flow }) => flow === 'implementation') ? gh.openPRs() : [];
  const all = issues.some(({ flow }) => flow === 'refinement') ? gh.allPRs() : [];
  const issueJobs = issues.flatMap(({ issue, flow }) => {
    if (!flow || gh.linkedPR(issue.number, flow === 'refinement' ? all : open)) return [];
    const number = issue.number;
    if (flow === 'implementation') {
      const gate = checkImplementationDependencies(gh, issue, apply);
      if (gate === 'waiting') return [];
      if (gate === 'refresh') {
        issue = gh.issue(number);
        if (issueFlow(issue) !== flow || labels(issue).has(blockedLabel) || gh.linkedPR(number) ||
            checkImplementationDependencies(gh, issue, false) !== 'ready') return [];
      }
    }
    return [{ flow, number, key: `${flow}:${number}:${issue.updated_at}`, revision: issue.updated_at }];
  });
  const comments = [
    ...gh.pages(`issues/comments?per_page=100&since=${encodeURIComponent(since)}`).filter((c) => /\/issues\/\d+$/.test(c.issue_url ?? '')).map((c) => ({ ...c, source: 'issue' })),
    // A linked inline comment follows its review's submission window, not this feed's creation window.
    ...gh.pages(`pulls/comments?per_page=100&since=${encodeURIComponent(since)}`).filter((c) => c.pull_request_review_id == null).map((c) => ({ ...c, source: 'review' })),
  ];
  const start = Date.parse(cursor);
  const end = Date.parse(cutoff);
  const inWindow = (time) => start <= time && time < end;
  const route = (message, pr) => commentFlow(parseCommentCommand(message, bot, login), pr);
  const prCache = new Map();
  const commandJobs = comments.flatMap((c) => {
    // Only new comments trigger work; edits don't replay a command.
    const time = Date.parse(c.created_at);
    if (!inWindow(time)) return [];
    const command = parseCommentCommand(c, bot, login);
    if (!command) return [];
    const url = c.source === 'review' ? c.pull_request_url : c.issue_url;
    const number = Number(url?.split('/').at(-1));
    if (!Number.isSafeInteger(number) || number < 1) return [];
    if (!prCache.has(number)) {
      // Use the issue snapshot for labels regardless of which comment source comes first.
      const item = gh.issue(number);
      prCache.set(number, item.pull_request ? item : null);
    }
    const pr = prCache.get(number);
    const flow = pr && commentFlow(command, pr);
    return flow ? [{ time, job: { flow, number, commentId: c.id, source: c.source, key: `${flow}:${c.source}:${c.id}` } }] : [];
  });
  const reviewJobs = discoverReviewCommands(gh, route, inWindow);
  return [...commandJobs, ...reviewJobs].sort((a, b) => a.time - b.time || a.job.commentId - b.job.commentId).map(({ job }) => job).concat(issueJobs);
}

export function getSubmittedReviews(gh, number) {
  const path = `pulls/${number}/reviews`;
  const reviews = new Map();
  for (const review of gh.pages(`${path}?per_page=100`)) {
    const { id } = review;
    if (!validId(id) || !Number.isFinite(reviewSubmissionTime(review)) || reviews.has(id)) continue;
    const comments = gh.pages(`${path}/${id}/comments?per_page=100`);
    reviews.set(id, { ...review, comments });
  }
  return [...reviews.values()];
}

export function getSpecs(gh, pr) {
  if (pr.changed_files > 3000) throw new Error('GitHub exposes only the first 3,000 changed PR files; split this spec PR');
  const files = gh.pages(`pulls/${pr.number}/files?per_page=100`);
  if (files.length !== pr.changed_files) throw new Error('GitHub returned an incomplete PR file list');
  return files.filter((f) => f.status === 'added' && /\.(md|markdown)$/i.test(f.filename)).map((f) => {
    const blob = gh.api(`git/blobs/${f.sha}`);
    if (blob.encoding !== 'base64' || blob.size > 256 * 1024) throw new Error('An added Markdown file is not readable within the 256 KiB per-file limit');
    return { path: f.filename, text: Buffer.from(blob.content, 'base64').toString('utf8') };
  });
}

export function removeLabel(gh, number, item, label) {
  if (labels(item).has(label)) gh.write('DELETE', `issues/${number}/labels/${encodeURIComponent(label)}`);
}
