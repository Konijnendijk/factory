# Issue #6: Skip bootstrap refinement after a matching PR was opened

## Goal and scope

Once a matching PR has been opened, the bootstrap poller must not refine the issue again, even if PR publication removed `ready-for-implementation` or the PR later closed without merging. Open, closed, and merged PRs count. Use the existing match rules: the `factory/issue-N` branch or a GitHub closing reference to the issue in this repository. An unrelated PR does not affect routing. If the only association is removed and GitHub no longer exposes it, the guard need not reconstruct it. See the owner's [permanent-guard clarification](https://github.com/Konijnendijk/factory/issues/6#issuecomment-7263323148) and [bootstrap limit](https://github.com/Konijnendijk/factory/issues/6#issuecomment-7263410815).

Apply the guard at issue discovery, before dispatch, and before publishing a refinement result. Keep the safeguard in the bootstrap poller; the BB refinement worker remains read-only. Do not change workflow labels, PR feedback, the future Factory, or the open-PR duplicate and recovery rules for implementation.

## Current checkout and evidence

- The branch `factory/issue-6` started at `bbd5b30`. Commit `8b96c53` implements and tests the guard; `3e64780` documents it. Before these changes, the poller checked for open PRs during implementation but did not check for matching PRs at any refinement stage.
- Configured local CI passed 8 tests on the baseline and 13 after the guard was implemented. Final review reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/e24cbdfbb0f686af-JGFyTA/task.json` from the control workspace on the clean checkout at `3e64780`: 13 passed, 0 failed, 0 skipped. `git diff --check` passed for the changes since `bbd5b30`.

## Implementation progress

1. **Complete: Implement and test the bootstrap PR guard.** Discovery reuses a paginated open/closed/merged PR snapshot for refinement candidates. Dispatch and publication each read fresh PR data and use the same branch and closing-reference matcher. Stale jobs stop before launch or publication, and incomplete PR lookup data does not clear the guard. Existing issue/discussion checks and open-only implementation checks remain in place.
2. **Complete: Document the bootstrap PR guard.** Updated the [bootstrap trigger and guard](../../bootstrap/README.md#refinement-pr-guard) and documented the bootstrap-only behavior in the [refinement entry](../../knowledge-base/flows/refinement.md) without changing the general workflow. Reviewed the matching rules, the three checks, and the observable-history limit against the poller code. Updated the entry's metadata and the [knowledge-base change log](../../knowledge-base/log.md).
3. **Complete: Review the original implementation and documentation against the acceptance criteria and rerun configured local CI.** The original change passed its checks before PR feedback.

## PR #10 feedback: Resolve conflicts with `main`

The [PR comment](https://github.com/Konijnendijk/factory/pull/10#issuecomment-7287459155) asks to resolve conflicts. Keep the issue #6 guard at all three stages and retain the `/factory` and legacy comment routing added by PR #9 on `main`. Resolve the overlap with a forward commit on `factory/issue-6`; do not merge or rewrite history.

- Review found a clean starting checkout at `7dad150` (`task.start`), with no subsequent commits. The fetched `origin/main` is `1b97e19` and the common ancestor is `bbd5b30`.
- A read-only three-tree preview (`git merge-tree bbd5b30 HEAD origin/main`) reports conflicts in `bootstrap/factory.mjs` (entry-point guard), `bootstrap/factory.test.mjs` (imports and test placement), and `bootstrap/github.mjs` (PR list construction). The README edits combine without conflict; keep both the refinement guard and the PR comment command documentation. No knowledge-base changes are needed for this feedback unless behavior changes.
- Configured local CI on `7dad150` passed 13 tests (0 failed, 0 skipped) via `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/452ab395ffcad28f-Ha9mKB/task.json` from the control workspace. `git diff --check bbd5b30..HEAD` passed. These checks cover the starting branch, not its compatibility with `main`.

**Complete: Remove the three overlaps with `main`.** Match `main`'s CLI entry-point guard, move refinement-only imports and fixtures outside PR #9's edited sections, and isolate the all-state GraphQL request from `main`'s open-only request block. The refinement guard still runs at discovery, dispatch, and publication and fails closed on incomplete historical data. Implementation still checks only open PRs for duplicates.

- The read-only three-tree preview of the staged changes against `origin/main` (`1b97e19`, base `bbd5b30`) had no conflict markers. Both README sections survived. The offline suite on a temporary copy of the preview passed 47 tests (0 failed, 0 skipped), including refinement and legacy and `/factory` comment routing. No merge or history rewrite was performed.

**Complete: Verify the conflict resolution at `cfeef5d`.** Reviewed the commit since `task.start`. A fresh read-only three-tree preview against fetched `origin/main` (`1b97e19`, base `bbd5b30`) had no conflict markers and retained both README sections. The offline suite on a temporary copy of that preview passed 47 tests (0 failed, 0 skipped), covering both the refinement guard and PR #9's slash and legacy comment routes.

- Reran configured local CI at `cfeef5d` with `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/452ab395ffcad28f-Ha9mKB/task.json` from the control workspace: 13 passed, 0 failed, 0 skipped. `git diff --check bbd5b30..HEAD` passed. No implementation work remains.

## PR #10 feedback: Show the guard in the diagram

The [inline review comment](https://github.com/Konijnendijk/factory/pull/10#discussion_r4743754157) asks to retain the refinement entry's low-text style. The checkout started clean at `65a3a0e` (`task.start`) with no later commits. At that point, the entry described the guard in a `Bootstrap PR guard` prose section but omitted it from the diagram. The earlier conflict feedback is complete and not part of this step.

- **Complete: Show the bootstrap PR guard in [the refinement diagram](../../knowledge-base/flows/refinement.md#refinement).** A matching open, closed, or merged PR stops bootstrap refinement before queueing, dispatch, or publication of either outcome. At publication the poller discards the result without posting questions or changing labels. Removed the prose section, refreshed the entry metadata, and repaired the [change log](../../knowledge-base/log.md) link. The [bootstrap README](../../bootstrap/README.md#refinement-pr-guard) still holds the matching rules and observable-history limit. No runtime changes or new tests.
- **Final review:** Reviewed `a6c8f49`, the only implementation commit since `65a3a0e`. The diagram matches `discover` in `bootstrap/github.mjs` and `prepare` and `publish` in `bootstrap/factory.mjs`; the publication guard precedes both result branches. The introduction and non-bootstrap path are unchanged, no link targets the removed heading, and the diff contains only documentation and plan changes.
- **Verification:** Reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/bd154ab8942ecf90-Zef0Kw/task.json` from the control workspace on `a6c8f49`: 13 passed, 0 failed, 0 skipped. `git diff --check bbd5b30..HEAD` passed. No work remains for this feedback.

## PR #10 feedback: Show one refinement flow for Factory

The [inline review comment](https://github.com/Konijnendijk/factory/pull/10#discussion_r4743881589) clarifies that the knowledge-base diagram describes the future, non-bootstrap Factory. Show a single webhook-driven flow that does not refine an issue again once a matching PR has opened, even if it has since closed or merged. This feedback changes the documented workflow only; it does not change bootstrap behavior or implement the future Factory.

- **Current checkout:** `factory/issue-6` started clean at `597de72` (`task.start`), with no later commits. The previous feedback is complete. The starting diagram branched on `Bootstrap poller?` for the trigger, dispatch, and publication; its non-bootstrap path bypassed the PR guard.
- **Baseline checks:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/45100f5f318e5eec-B2dkuN/task.json` from the control workspace on `597de72`: 13 passed, 0 failed, 0 skipped. `git diff --check bbd5b30..HEAD` passed. These checks cover the starting checkout, not the requested diagram change.
- **Complete: Show one webhook-driven [Factory refinement flow](../../knowledge-base/flows/refinement.md#refinement).** Preserved the label eligibility checks and both outcomes. A matching open, closed, or merged PR stops the flow before assessment. If a matching PR opens during assessment, Factory discards the result before posting questions or changing labels. Removed the bootstrap conditions and polling, queue, and dispatch details. Refreshed the entry metadata and [knowledge-base change log](../../knowledge-base/log.md). The bootstrap README and runtime code are unchanged.
- **Implementation verification:** Checked 15 diagram paths covering label eligibility, existing and newly opened matching PRs in all three states, an unrelated PR, and both outcomes without a match. No new runtime tests were added.
- **Complete: Final review of `2fc1d48`, the only implementation commit since `597de72`.** The diagram has one webhook entry and no bootstrap, polling, queue, or dispatch branches. The original label gates still exit early. An ever-opened matching PR stops assessment; a match that opens after the first check stops both publication paths before questions or label changes. With no matching PR, both original outcomes remain. The entry metadata and change-log link are current, and there is no diff under `bootstrap/` for this feedback.
- **Final verification:** Reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/45100f5f318e5eec-B2dkuN/task.json` from the control workspace on committed `2fc1d48`: 13 passed, 0 failed, 0 skipped. `git diff --check bbd5b30..HEAD` passed. No implementation or CI work remains.

## PR #10 feedback: Write one change-log entry for the final PR

The [inline review comment](https://github.com/Konijnendijk/factory/pull/10#discussion_r4743896928) asks for one self-contained change-log line about the net change, as if the PR were published as a single commit. It does not ask to squash or merge the branch.

- **Current checkout:** `factory/issue-6` started clean at `c2bff5c` (`task.start`), with no later commits. Relative to `main`, the PR adds three bullets to the [knowledge-base change log](../../knowledge-base/log.md): one about the final webhook flow and two about interim bootstrap documentation. The [refinement diagram](../../knowledge-base/flows/refinement.md#refinement) already shows the intended final behavior.
- **Complete: Consolidate the change log.** Replaced the three PR-added bullets with one standalone bullet linking to the refinement diagram and stating that Factory does not refine an issue again after a matching PR opens, even if it later closes or merges. Kept the dated heading required by the [authoring guide](../../knowledge-base/writing-knowledge-entries.md) and preserved all pre-existing entries. The diagram, bootstrap README, and runtime code are unchanged by this step.
- **Final review:** `1bec943` is the only implementation commit since `task.start` (`c2bff5c`) and changes only the log and this plan. The cumulative log diff (`origin/main...HEAD`) adds exactly one bullet under `2026-11-30` and deletes no pre-existing entries. The relative link resolves to the `Refinement` heading, and the wording matches the diagram’s PR guard without relying on issue context.
- **Final verification:** Reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/b474e2e1fc7f4b96-zZ7qCx/task.json` from the control workspace on `1bec943`: 13 passed, 0 failed, 0 skipped. `git diff --check` passed for both the feedback diff and the cumulative PR diff. No implementation or CI work remains.

## Regression coverage

Offline fixtures in `bootstrap/factory.test.mjs` exercise discovery and the poller's dispatch/publication paths without GitHub or BB calls.

- **Discovery after PR publication:** A `factory-managed` issue whose ready label was removed does not queue refinement when a matching PR exists. Cover open, closed without merging, and merged PRs, and both branch and same-repository closing-reference matches. Verify the lookup covers more than just open PRs.
- **Before dispatch:** A queued refinement job becomes ineligible when a matching PR appears, even if the issue revision has not changed. Verify the worker does not launch.
- **Before publication:** A matching PR appears while refinement is running or awaiting publication. Verify that neither a `questions` result nor a `ready` result causes a comment or label write.
- **Normal routing and duplicate protection:** Without a matching PR (including an unrelated PR or a closing reference to the same issue number in another repository), use normal refinement routing. A ready issue with a matching open PR still cannot start duplicate implementation; historical PRs do not change the existing implementation rule.
- **Incomplete lookups:** Reject a truncated PR list or closing-reference list rather than allowing refinement on incomplete data.
