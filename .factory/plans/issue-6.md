# Issue #6: Skip bootstrap refinement after a matching PR was opened

## Goal and scope

Once a matching PR has been opened, the bootstrap poller must not refine the issue again, even if PR publication removed `ready-for-implementation` or the PR later closed without merging. Open, closed, and merged PRs count. Use the existing match rules: the `factory/issue-N` branch or a GitHub closing reference to the issue in this repository. An unrelated PR does not affect routing. If the only association is removed and GitHub no longer exposes it, the guard need not reconstruct it. See the owner's [permanent-guard clarification](https://github.com/Konijnendijk/factory/issues/6#issuecomment-7263323148) and [bootstrap limit](https://github.com/Konijnendijk/factory/issues/6#issuecomment-7263410815).

Apply the guard at issue discovery, before dispatch, and before publishing a refinement result. Keep the safeguard in the bootstrap poller; the BB refinement worker remains read-only. Do not change workflow labels, PR feedback, the future Factory, or the open-PR duplicate and recovery rules for implementation.

## Current checkout and evidence

- The branch `factory/issue-6` started at `bbd5b30`. It was clean, with no commits since the task start and no existing issue #6 plan.
- `bootstrap/github.mjs` lists and matches open PRs only for implementation candidates in discovery. `bootstrap/factory.mjs` rechecks open PRs for implementation but does not check PRs before refinement dispatch or publication. The existing refinement publication checks compare routing, title, body, and discussion; those checks do not detect a matching PR on their own.
- Baseline configured CI: ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/e24cbdfbb0f686af-JGFyTA/task.json` from the control workspace. All 8 tests passed. This is pre-change evidence only; the suite does not cover the requested guard.

## Implementation progress

1. **Complete: Implement and test the bootstrap PR guard.** Discovery reuses a paginated open/closed/merged PR snapshot for refinement candidates. Dispatch and publication each read fresh PR data and use the same branch and closing-reference matcher. Stale jobs stop before launch or publication, and incomplete PR lookup data does not clear the guard. Existing issue/discussion checks and open-only implementation checks remain in place.
   - Configured local CI before committing the step: 13 passed, 0 failed (`node --test bootstrap/factory.test.mjs`).
2. **Next: Update documentation.** Update the trigger in `bootstrap/README.md` and add a bootstrap-specific explanation to `knowledge-base/flows/refinement.md`. Describe the three checks, why closing a PR does not re-enable refinement, and the limit of observable links. Keep the general workflow distinct from the bootstrap behavior. Update the entry metadata and `knowledge-base/log.md` per the knowledge-base authoring guide.
3. Rerun configured local CI after the documentation changes and record evidence here. Verify that the final diff stays in scope and the checkout is clean with the plan committed.

## Regression coverage

Offline fixtures in `bootstrap/factory.test.mjs` exercise discovery and the poller's dispatch/publication paths without GitHub or BB calls.

- **Discovery after PR publication:** A `factory-managed` issue whose ready label was removed does not queue refinement when a matching PR exists. Cover open, closed without merging, and merged PRs, and both branch and same-repository closing-reference matches. Verify the lookup covers more than just open PRs.
- **Before dispatch:** A queued refinement job becomes ineligible when a matching PR appears, even if the issue revision has not changed. Verify the worker does not launch.
- **Before publication:** A matching PR appears while refinement is running or awaiting publication. Verify that neither a `questions` result nor a `ready` result causes a comment or label write.
- **Normal routing and duplicate protection:** Without a matching PR (including an unrelated PR or a closing reference to the same issue number in another repository), use normal refinement routing. A ready issue with a matching open PR still cannot start duplicate implementation; historical PRs do not change the existing implementation rule.
- **Incomplete lookups:** Reject a truncated PR list or closing-reference list rather than allowing refinement on incomplete data.
