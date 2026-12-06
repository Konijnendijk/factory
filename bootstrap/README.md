# Factory bootstrap

Four [BB workflows](workflows/) implement the [knowledge-base flows](../knowledge-base/flows/index.md). This bootstrap is the first Factory: it runs against this repository to build the full implementation. No webhook receiver, public endpoint, or GitHub Action is needed. A Node poller calls `gh` for GitHub state, launches BB workflow runs, and applies their results. Agents can only draft or work in a local job checkout by convention; the poller performs publication and re-runs local CI before pushing.

| Workflow | Trigger | Result |
| --- | --- | --- |
| [`refinement`](workflows/refinement.js) | Open `factory-managed` issue with neither `pending-questions` nor `ready-for-implementation` and [no matching PR in any state](#refinement-pr-guard) | Post questions and add `pending-questions`, or add `ready-for-implementation`. Remove `pending-questions` after answering to request a new assessment. |
| [`implementation`](workflows/implementation.js) | Open `factory-managed` + `ready-for-implementation` issue with no open PR closing it (or on its `factory/issue-N` branch) and [no open dependencies](#implementation-dependencies) | Plan, implement and run CI in steps. Open a `factory-managed` PR with `Closes #N`, then remove `ready-for-implementation` from the issue. |
| [`pr-comments`](workflows/pr-comments.js) | `/factory <feedback>` or legacy `@BOT` on an open `factory-managed` PR | Acknowledge the feedback, reuse the implementation loop, push to the existing PR branch, and edit the acknowledgement with the result. |
| [`spec-to-issues`](workflows/spec-to-issues.js) | `/factory spec-to-issues` or legacy `@BOT spec-to-issues` on a closed PR | Read newly added Markdown from the PR and create `factory-managed` issues if it introduced a spec. |

## PR comment commands

Put a command in a comment on the PR's **Conversation** tab, an inline review comment, or the summary of a submitted PR review. Ordinary issue comments do not trigger these workflows.

- After optional leading whitespace, the first whitespace-delimited token must be exactly `/factory`. A bare `/factory`, `/FACTORY`, `/factory-extra`, or `/factory` later in the message does not trigger a slash command. Factory-marked messages cannot trigger slash commands.
- On an open `factory-managed` PR, put your feedback after `/factory`, for example, `/factory fix the title typo`. The slash form `/factory spec-to-issues` is reserved for closed PRs and is not treated as feedback on open PRs.
- On a closed PR, use `/factory spec-to-issues`. Trailing text is allowed, for example, `/factory spec-to-issues please`.
- Both slash and legacy commands require repository write access or higher. The account authenticated in `gh` can post slash commands; no dedicated bot account is required. For legacy commands, start the comment or review summary with `@BOT` (replace `BOT` with the configured handle). The poller ignores `@BOT` commands from its own authenticated account.

To request work on a whole review of an open `factory-managed` PR, add your inline feedback, put `/factory handle this review` at the start of the review summary, and submit the review. You only need the one command: the feedback run includes the summary and all inline comments in that review, even those without commands.

For PR feedback, an eligible, authorized command in the summary or in a linked inline comment selects the whole submitted review. Factory queues only one job for that review, even if it contains multiple `/factory` or `@BOT` commands. A command in a Conversation comment or a standalone inline comment (one not linked to a review) selects only that comment. Other reviews and PR text are context only; they don't authorize additional work.

## Refinement PR guard

For issue `#N`, a PR in this repository matches if its head branch is exactly `factory/issue-N` or GitHub reports a closing reference to `#N` in this repository. A plain mention of `#N` or a reference to the same issue number in another repository does not count. Unrelated PRs do not affect refinement.

The poller checks for matching PRs at three points:

1. **Discovery:** Do not queue refinement if a matching PR exists.
2. **Before dispatch:** Fetch fresh PR data and skip a queued job if a matching PR now exists.
3. **Before publishing a result:** Fetch fresh PR data and discard the result if a matching PR now exists. Do not post clarification questions or change labels.

Open, closed without merging, and merged PRs all count. Opening a matching PR ends refinement for the issue: removing `ready-for-implementation` at PR publication or closing the PR does not restart refinement. The guard uses the PR data GitHub exposes at each check. If GitHub no longer exposes the only closing reference and the branch does not match, the poller does not reconstruct that past association.

This guard applies only to bootstrap refinement. Implementation's duplicate-PR check still considers only open PRs.

## Implementation dependencies

In an issue's `## Dependencies` section, list issues or PRs in this repository as `#123`, `GH-123`, `OWNER/REPO#123`, or full GitHub `/issues/123` or `/pull/123` links. Missing targets and references to other repositories are ignored. Closed issues and PRs don't block implementation, even if a PR closed without merging.

The poller checks dependencies when finding eligible implementation jobs and again before dispatch. Live polling adds `blocked` while any dependency is open. It rechecks on later polls and removes `blocked` once the last dependency closes. If the issue is still eligible, implementation can start without an issue edit or manual retry. Preview filters out issues with open dependencies but doesn't change labels. A dependency lookup failure doesn't count as clearance.

## Setup

1. Use a **dedicated, persistent BB thread** in a control checkout that contains `bootstrap/`. Enable the plugin with `bb plugin enable workflows` if needed. Workers inherit the origin thread's permissions and need shell/file access to that checkout. See [Worker models](#worker-models) for model selection. Install Node.js 20+, Git, and `gh` on the host (also Git Bash on Windows), and configure Git commit identity.
2. Authenticate `gh` on GitHub.com with an account that can read collaboration permissions, manage issues and labels, create PRs, and push topic branches. Use the same account for polling and posting `/factory` commands, or use a dedicated Factory identity for polling. If you use legacy `@BOT` commands, post them from a different account with repository write access or higher. Create the repository labels `factory-managed`, `pending-questions`, `ready-for-implementation`, and `blocked` before enabling live polling. Use branch protection; the poller never merges.
3. The poller uses this repository's checked-in [`.factory/config.json`](../.factory/config.json) by default. It contains the local CI commands and points to [Factory guidance](../.factory/guidance/) and the shared GitHub [issue](../.github/ISSUE_TEMPLATE/factory.md) and [PR](../.github/pull_request_template.md) templates. Once these files are on the default branch, GitHub offers **Factory work item** in the new-issue chooser and pre-fills new PRs. The configured local CI expects `bootstrap/` to be on the target base branch. To use another config, pass `--config <path>`. Issue type comes from the GitHub type, `type:<name>`, or a mapped label. `task` is for scoped repository changes; `spec` is for authoring or revising a specification. Unmatched types use `default`. `bot` defaults to the authenticated `gh` handle.
4. From the BB thread context, validate the sources and preview the current candidates without writing anything:

   ```sh
   node bootstrap/factory.mjs --validate
   node bootstrap/factory.mjs
   ```

5. Start the poller only when ready to enable GitHub writes:

   ```sh
   node bootstrap/factory.mjs --apply --watch
   ```

   `--apply` without `--watch` does one tick and exits. You can use that form in a scheduled BB **agent** automation targeting the persistent thread: `bb automation create --project <project-id> --name 'Factory poll' --cron '*/2 * * * *' --timezone UTC --target-thread <thread-id> --prompt 'Run node bootstrap/factory.mjs --apply once, report any errors, and do not take any other action.'` A server-side script automation does not supply the origin thread context that `bb workflows run` needs. Do not run a scheduled tick and `--watch` together. BB completion notices are informational; the next poll consumes the result.

## Worker models

| Work type | Plan and reassess | Implement and test |
| --- | --- | --- |
| `task` (including untyped issues) | Pi `openai-codex/gpt-6.1-terra`, high | Pi `vertex-meta/muse-ember-1.0`, high |
| `spec` | Pi `openai-codex/gpt-6.2-sol`, medium | Pi `openai-codex/gpt-6.2-sol`, high |

PR feedback uses the same model selection and implementation guide as the issue identified by its `factory/issue-N` branch. Without a source issue, feedback uses task models and the default guide.

Spec-to-issues uses Pi `openai-codex/gpt-6.2-sol` with medium reasoning. Refinement and explicitly typed work other than `task` or `spec` inherit the origin thread's model selection.

## Polling and recovery

- Dry run shows current issue candidates and eligible PR commands from the last five minutes. Live polling starts at the first live tick, not at repository history. Conversation and standalone inline comments use their creation time. A review summary and its linked inline comments use the review's submission time, even if the inline comments were drafted earlier. Pending reviews do not trigger work.
- The poller reads current message bodies in that window, so an edit before first discovery can introduce a command. Later edits and repeated polls do not replay commands. Factory tracks each submitted review by its stable review ID. The poller rechecks the triggering message, author permissions, and PR eligibility before dispatch and publication. Polling observes current snapshots, not every transient webhook event.
- The poller processes one job at a time. The ignored `bootstrap/.factory-local/` directory contains the queue, run IDs, task snapshots and isolated Git clones. Keep it between runs. Use the same checkout and origin thread; do not archive the thread while work is in flight.
- Successful runs are applied on a later tick. Failed jobs are visible in `bootstrap/.factory-local/state.json`. Stop the watch process and run `node bootstrap/factory.mjs --apply --retry '<job-key>'` to retry. A publication retry reuses the saved result; a new worker attempt gets a fresh checkout. If a job is `dispatching` after an interrupted launch, inspect `bb workflows list` and adopt the matching run with `--retry '<job-key>' --adopt '<run-id>'`. Retry without `--adopt` only after confirming that no matching BB run started. Remove `bootstrap/.factory-local/poll.lock` only after confirming that no poll process is alive.
- Fork feedback is not applied. Publication requires a clean clone, actual implementation changes, a committed plan, passing configured checks, and an unchanged destination branch tip. The default implementation limit is six steps (`maxSteps`); large or incomplete spec inputs fail explicitly rather than publishing a partial batch. The bot does not post tokens or raw failure output to PRs.

Only enable this in a repository whose code and write access you trust. Local CI executes repository code, and BB workers can access whatever their host permissions allow. Use an isolated host or account with least-privilege credentials; prompts are not a sandbox.

Tests: `node --test bootstrap/factory.test.mjs`.
