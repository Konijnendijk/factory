# Issue #6: Skip bootstrap refinement after a matching PR was opened

## Goal and scope

Once a matching PR has been opened, the bootstrap poller must not refine the issue again, even if PR publication removed `ready-for-implementation` or the PR later closed without merging. Open, closed, and merged PRs count. Use the existing match rules: the `factory/issue-N` branch or a GitHub closing reference to the issue in this repository. An unrelated PR does not affect routing. If the only association is removed and GitHub no longer exposes it, the guard need not reconstruct it. See the owner's [permanent-guard clarification](https://github.com/Konijnendijk/factory/issues/6#issuecomment-7263323148) and [bootstrap limit](https://github.com/Konijnendijk/factory/issues/6#issuecomment-7263410815).

Apply the guard at issue discovery, before dispatch, and before publishing a refinement result. Keep the safeguard in the bootstrap poller; the BB refinement worker remains read-only. Do not change workflow labels, PR feedback, the future Factory, or the open-PR duplicate and recovery rules for implementation.

## Current checkout and evidence

- The branch `factory/issue-6` started at `bbd5b30`. Before the documentation step, `8b96c53` was the only commit since the task start. It implements the guard and adds regression tests. The checkout was clean at that review, and `git diff --check` passed for the committed changes.
- Before `8b96c53`, the poller checked for open PRs during implementation but did not check for matching PRs at any stage of refinement. The original issue and discussion checks alone did not detect PR publication.
- At `bbd5b30`, configured local CI passed 8 tests. At `8b96c53`, this review ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/e24cbdfbb0f686af-JGFyTA/task.json` from the control workspace: 13 passed, 0 failed. This verifies the guard and regression tests before the documentation step.

## Implementation progress

1. **Complete: Implement and test the bootstrap PR guard.** Discovery reuses a paginated open/closed/merged PR snapshot for refinement candidates. Dispatch and publication each read fresh PR data and use the same branch and closing-reference matcher. Stale jobs stop before launch or publication, and incomplete PR lookup data does not clear the guard. Existing issue/discussion checks and open-only implementation checks remain in place.
2. **Complete: Document the bootstrap PR guard.** Updated the [bootstrap trigger and guard](../../bootstrap/README.md#refinement-pr-guard) and added a [bootstrap-only note](../../knowledge-base/flows/refinement.md#bootstrap-pr-guard) without changing the general workflow. Reviewed the matching rules, the three checks, and the observable-history limit against the poller code. Updated the entry's metadata and the [knowledge-base change log](../../knowledge-base/log.md).
   - Configured local CI with the documentation changes before commit: `node --test bootstrap/factory.test.mjs` passed all 13 tests (0 failed). Rerun configured CI on the committed checkout and report that result and checkout status in the workflow result.

## Regression coverage

Offline fixtures in `bootstrap/factory.test.mjs` exercise discovery and the poller's dispatch/publication paths without GitHub or BB calls.

- **Discovery after PR publication:** A `factory-managed` issue whose ready label was removed does not queue refinement when a matching PR exists. Cover open, closed without merging, and merged PRs, and both branch and same-repository closing-reference matches. Verify the lookup covers more than just open PRs.
- **Before dispatch:** A queued refinement job becomes ineligible when a matching PR appears, even if the issue revision has not changed. Verify the worker does not launch.
- **Before publication:** A matching PR appears while refinement is running or awaiting publication. Verify that neither a `questions` result nor a `ready` result causes a comment or label write.
- **Normal routing and duplicate protection:** Without a matching PR (including an unrelated PR or a closing reference to the same issue number in another repository), use normal refinement routing. A ready issue with a matching open PR still cannot start duplicate implementation; historical PRs do not change the existing implementation rule.
- **Incomplete lookups:** Reject a truncated PR list or closing-reference list rather than allowing refinement on incomplete data.
