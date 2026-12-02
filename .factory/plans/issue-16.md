# Issue #16: Handle ticket dependencies

## Goal and scope

Bootstrap must not start implementation of an otherwise eligible ticket while any same-repository issue or PR referenced in `## Dependencies` is open. Add `blocked` while it waits. When the last open dependency closes, remove `blocked` and start implementation automatically if the ticket is still eligible. Leave refinement, PR feedback, existing duplicate-PR rules, and the future Temporal implementation unchanged.

The owner clarified that missing targets and other repositories do not count, and that both merging a PR and closing it without merging unblock the ticket ([issue clarification](https://github.com/Konijnendijk/factory/issues/16#issuecomment-7289942758), [PR clarification](https://github.com/Konijnendijk/factory/issues/16#issuecomment-7290379130), [closed PR clarification](https://github.com/Konijnendijk/factory/issues/16#issuecomment-7290463531)). Support the [GitHub-documented issue and PR reference forms](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/autolinked-references-and-urls#issues-and-pull-requests): `#N`, `GH-N`, `OWNER/REPO#N` (user or organization), and GitHub `/issues/N` and `/pull/N` URLs, limited to this repository.

## Progress

1. **Parse and resolve dependencies — complete.** `parseDependencies` reads the `## Dependencies` section, skips template comments and fenced examples, and deduplicates same-repository references by number. `gh.openDependencies(body)` uses only the configured repository's issues endpoint, which reports state for both issues and PRs. It returns open dependency numbers, ignores confirmed 404s, and surfaces other lookup failures. Polling, labels, and the diagram are unchanged. The six new offline parser and lookup tests passed in a focused run.

## Remaining steps

2. **Gate bootstrap implementation.** Check dependencies during discovery and recheck before cloning or dispatching a queued implementation job. Keep otherwise eligible blocked issues in consideration on later polls, even when the issue's own timestamp has not changed. In live polling, add or remove `blocked` only when needed; keep dry-run discovery read-only. Account for label writes changing `updated_at`: don't enqueue or dispatch based on the stale revision, or lose or duplicate a job on unblock. Preserve other jobs and the existing eligibility and duplicate-PR checks. Align label setup with the existing bootstrap label requirements and document any operator action in the bootstrap README. Verify with offline poll and dispatch tests.
3. **Update the implementation diagram.** Show the open-dependency gate before implementation starts and that the issue is reconsidered when dependencies close. Describe the end state, not the bootstrap mechanism. Use minimal prose and follow the knowledge-base metadata and change-log guidance.
4. **Reassess and verify.** Review commits and the actual diff against the criteria, rerun configured local CI, and check that the final plan is committed and the checkout is clean.

## Tests and evidence

- **Unit — reference parsing:** No section, empty or `None` section, and references only in other sections produce no dependencies. Cover each supported form, multiple and duplicate references, case-insensitive repository matching, and foreign qualified references or links that must not become local references. Exercise section boundaries and template comments.
- **Unit/component — lookup with fake GitHub responses:** Verify that only open issues and PRs are returned from a mixed list. Closed issues, merged PRs, PRs closed without merging, and missing targets are omitted. An explicit PR URL does not match an ordinary issue with that number. Verify that lookups use only the configured repository and that non-404 failures and invalid responses are surfaced, even if a prior lookup found an open target.
- **Component — discovery and dispatch with fake effects:** An open dependency yields no implementation dispatch and adds `blocked` once, with no writes in preview. Repeated polls keep checking blocked candidates without starving other jobs. Closing the final dependency, without a manual edit to the dependent issue, removes the label and permits one dispatch at a current revision; repeated polls and label-induced revision changes do not duplicate it. A dependency that opens after discovery prevents the queued job from cloning or launching. Keep existing coverage for refinement, linked PR guards, and PR feedback.
- **Manual — knowledge-base diagram:** Confirm that the open-dependency decision precedes implementation, the waiting path is reconsidered, and the diagram does not mention bootstrap or Temporal details.
- **Baseline:** The checkout was clean on `factory/issue-16` at `69e3110a49c6a41b5f24f63b6fc7c36a96c140a7`, with no commits since `task.start` and no existing plan. `discover` currently lists open issues each discovery window and keys jobs by the issue's `updated_at`. `prepare` checks that revision and looks for a matching open PR before cloning, but neither path checks dependencies. The implementation diagram has no dependency gate.
- **Baseline local CI:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/98bb75df06c7d48f-LHzloR/task.json` from the control workspace: 142 passed, 0 failed, 0 skipped. The baseline suite does not verify dependency handling.

## Knowledge-base updates

- [Implementation workflow](../../knowledge-base/flows/implementation.md): Add the open-dependency decision and wait/recheck path to the diagram.
- [Change log](../../knowledge-base/log.md): Record the diagram update per the [writing guide](../../knowledge-base/writing-knowledge-entries.md). The existing index entry is unchanged.
