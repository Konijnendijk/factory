import { ghJSON, issueFlow, commentFlow, labels, marker } from './core.mjs';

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
  const pr = (number) => api(`pulls/${number}`);
  const comments = (number) => pages(`issues/${number}/comments?per_page=100`);
  const addLabel = (number, label) => write('POST', `issues/${number}/labels`, { labels: [label] });
  const editComment = (id, body) => write('PATCH', `issues/comments/${id}`, { body });
  const permission = (login) => api(`collaborators/${encodeURIComponent(login)}/permission`).permission;
  const canCommand = (login) => ['admin', 'maintain', 'write'].includes(permission(login));
  const getComment = (source, id) => api(`${source === 'review' ? 'pulls' : 'issues'}/comments/${id}`);
  const statusComment = (number, login, key, text) => {
    const tag = marker(key);
    const existing = comments(number).find((c) => c.user?.login?.toLowerCase() === login.toLowerCase() && c.body?.split(/\r?\n/).includes(tag));
    const body = `${text}\n\n${tag}`;
    return existing ?? write('POST', `issues/${number}/comments`, { body });
  };
  return { api, pages, issue, pr, linkedPR, openPRs, allPRs, comments, getComment, canCommand, statusComment, editComment, addLabel, write };
}

export const issueBranch = (number) => `factory/issue-${number}`;

export function discover(gh, { bot, login, cursor, since, cutoff }) {
  const issues = gh.pages('issues?state=open&per_page=100').map((issue) => ({ issue, flow: issueFlow(issue) }));
  const open = issues.some(({ flow }) => flow === 'implementation') ? gh.openPRs() : [];
  const all = issues.some(({ flow }) => flow === 'refinement') ? gh.allPRs() : [];
  const issueJobs = issues.flatMap(({ issue, flow }) => {
    if (!flow || gh.linkedPR(issue.number, flow === 'refinement' ? all : open)) return [];
    return [{ flow, number: issue.number, key: `${flow}:${issue.number}:${issue.updated_at}`, revision: issue.updated_at }];
  });
  const comments = [
    ...gh.pages(`issues/comments?per_page=100&since=${encodeURIComponent(since)}`).filter((c) => /\/issues\/\d+$/.test(c.issue_url ?? '')).map((c) => ({ ...c, source: 'issue' })),
    ...gh.pages(`pulls/comments?per_page=100&since=${encodeURIComponent(since)}`).map((c) => ({ ...c, source: 'review' })),
  ];
  const prCache = new Map();
  const commandJobs = comments.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id).flatMap((c) => {
    // Only new comments trigger work; edits don't replay a command.
    if (c.created_at < cursor || c.created_at >= cutoff || !c.user || c.user.login.toLowerCase() === login.toLowerCase() ||
        (c.body ?? '').trimStart().toLowerCase().split(/\s+/)[0] !== `@${bot.toLowerCase()}`) return [];
    const url = c.source === 'review' ? c.pull_request_url : c.issue_url;
    const number = Number(url?.split('/').at(-1));
    if (!Number.isSafeInteger(number) || number < 1) return [];
    if (!prCache.has(number)) {
      const item = c.source === 'issue' ? gh.issue(number) : null;
      prCache.set(number, c.source === 'review' || item.pull_request ? item ?? gh.pr(number) : null);
    }
    const pr = prCache.get(number);
    const flow = pr && commentFlow(c, pr, bot);
    return flow ? [{ flow, number, commentId: c.id, source: c.source, key: `${flow}:${c.source}:${c.id}` }] : [];
  });
  return [...commandJobs, ...issueJobs];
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
