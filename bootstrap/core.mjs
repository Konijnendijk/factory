import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

export const flows = ['refinement', 'implementation', 'pr-comments', 'spec-to-issues'];

export function labels(item) {
  return new Set((item.labels ?? []).map(({ name }) => name));
}

export function issueFlow(issue, hasOpenPR = false) {
  const tags = labels(issue);
  if (issue.pull_request || issue.state !== 'open' || !tags.has('factory-managed')) return null;
  if (tags.has('ready-for-implementation')) return hasOpenPR ? null : 'implementation';
  return tags.has('pending-questions') ? null : 'refinement';
}

export function parseCommentCommand(comment, bot, login) {
  const author = comment.user?.login;
  if (!author) return null;
  const body = comment.body ?? '';
  const [prefix, argument] = body.trim().split(/\s+/, 2);
  const slash = prefix === '/factory';
  if (slash) {
    // The polling account may send slash commands, but its marked output cannot.
    if (!argument || /<!-- factory:[\w:.+-]+ -->/.test(body)) return null;
  } else if (prefix.toLowerCase() !== `@${bot.toLowerCase()}` || author.toLowerCase() === login.toLowerCase()) {
    return null;
  }
  return { slash, spec: argument?.toLowerCase() === 'spec-to-issues' };
}

export function commentFlow(command, pr) {
  if (!command) return null;
  if (pr.state === 'closed') return command.spec ? 'spec-to-issues' : null;
  if (pr.state === 'open' && !(command.slash && command.spec) && labels(pr).has('factory-managed')) return 'pr-comments';
  return null;
}

export function marker(key) {
  // Only the caller selects the ASCII key. Don't interpolate arbitrary comment text here.
  if (!/^[\w:.+-]+$/.test(key)) throw new Error('Invalid marker key');
  return `<!-- factory:${key} -->`;
}

export function command(exe, args, { cwd, input, bb = false } = {}) {
  const env = { ...process.env, GH_PROMPT_DISABLED: '1', GIT_TERMINAL_PROMPT: '0', NO_COLOR: '1' };
  let launch = exe;
  if (bb && process.platform === 'win32') {
    // BB ships a shell launcher and cmd shim on Windows. Keep JSON out of cmd quoting.
    launch = 'bash';
    args = ['-c', 'exec "$@"', 'bb', exe, ...args];
    env.MSYS2_ARG_CONV_EXCL = '*';
  }
  const result = spawnSync(launch, args, { cwd, input, env, encoding: 'utf8', timeout: 300_000, maxBuffer: 32 * 1024 * 1024, windowsHide: true });
  if (result.error) throw result.error;
  // Some BB Windows builds abort in libuv teardown *after* writing the CLI envelope.
  const teardown = bb && process.platform === 'win32' && /^Assertion failed: !\(handle->flags & UV_HANDLE_CLOSING\), file src\\win\\async\.c, line \d+\s*$/.test(result.stderr);
  if (result.status !== 0 && !teardown) throw new Error(`${exe} exited ${result.status}: ${result.stderr.trim().slice(-1000)}`);
  return result.stdout.trimEnd();
}

export function bbJSON(args, cwd) {
  const result = JSON.parse(command(process.env.BB_CLI || 'bb', args, { cwd, bb: true }));
  if (result?.ok === false) throw new Error(result.error.message);
  return result;
}

export function ghJSON(args, input) {
  const result = command('gh', args[0] === 'api' ? ['api', '--hostname', 'github.com', ...args.slice(1)] : args,
    { input: input === undefined ? undefined : JSON.stringify(input) });
  return result ? JSON.parse(result) : null;
}

export function git(cwd, ...args) {
  return command('git', args, { cwd });
}

export function runChecks(task) {
  for (const [exe, ...args] of task.checks) {
    console.log(`CI: ${JSON.stringify([exe, ...args])}`);
    const out = command(exe, args, { cwd: resolve(task.checkout) });
    if (out) console.log(out);
  }
}
