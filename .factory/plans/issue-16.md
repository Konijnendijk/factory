# Issue #16: Handle ticket dependencies

## Goal and scope

Bootstrap must not start implementation of an otherwise eligible ticket while any same-repository issue or PR referenced in `## Dependencies` is open. Add `blocked` while it waits. When the last open dependency closes, remove `blocked` and start implementation automatically if the ticket is still eligible. Leave refinement, PR feedback, existing duplicate-PR rules, and the future Temporal implementation unchanged.

The owner clarified that missing targets and other repositories do not count, and that both merging a PR and closing it without merging unblock the ticket ([issue clarification](https://github.com/Konijnendijk/factory/issues/16#issuecomment-7289942758), [PR clarification](https://github.com/Konijnendijk/factory/issues/16#issuecomment-7290379130), [closed PR clarification](https://github.com/Konijnendijk/factory/issues/16#issuecomment-7290463531)). Support the [GitHub-documented issue and PR reference forms](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/autolinked-references-and-urls#issues-and-pull-requests): `#N`, `GH-N`, `OWNER/REPO#N` (user or organization), and GitHub `/issues/N` and `/pull/N` URLs, limited to this repository.

## Progress

1. **Parse and resolve dependencies — complete (`90c41a3`).** `parseDependencies` reads `## Dependencies`, skips template comments and fenced examples, and deduplicates same-repository references by number. `gh.openDependencies(body)` uses only the configured repository's issues endpoint, which reports state for both issues and PRs. It returns open dependency numbers, ignores confirmed 404s, and surfaces other lookup failures. Six offline tests cover parsing and lookup. This is the only commit since `task.start`; the checkout was clean at reassessment.

2. **Gate bootstrap implementation — complete.** Discovery and preparation check open dependencies only after the existing eligibility and open-PR checks. Preview is read-only. Live polling changes `blocked` only when needed and requires that repository label at startup. Discovery revalidates the issue after label removal before queueing its current revision. Preparation defers without collecting discussion or cloning if a dependency is open or the label was just removed. The poller discards only the deferred queue entry and can dispatch unrelated work in the same tick; later discovery can enqueue the same key if `updated_at` didn't change. Lookup failures stop pickup. The bootstrap README documents label setup and behavior. Refinement, PR workflows, and publication are unchanged.

## Remaining steps

3. **Update the implementation diagram (next).** Show the open-dependency gate before implementation starts and that the issue is reconsidered when dependencies close. Describe the end state, not the bootstrap mechanism. Use minimal prose and follow the knowledge-base metadata and change-log guidance.
4. **Reassess and verify.** Review commits and the actual diff against the criteria, rerun configured local CI, and check that the final plan is committed and the checkout is clean.

## Tests and evidence

- **Unit — reference parsing:** No section, empty or `None` section, and references only in other sections produce no dependencies. Cover each supported form, multiple and duplicate references, case-insensitive repository matching, and foreign qualified references or links that must not become local references. Exercise section boundaries and template comments.
- **Unit/component — lookup with fake GitHub responses:** Verify that only open issues and PRs are returned from a mixed list. Closed issues, merged PRs, PRs closed without merging, and missing targets are omitted. An explicit PR URL does not match an ordinary issue with that number. Verify that lookups use only the configured repository and that non-404 failures and invalid responses are surfaced, even if a prior lookup found an open target.
- **Component — discovery and dispatch with fake effects:** Missing or empty sections and nonexistent targets allow pickup. With multiple dependencies, any open issue or PR prevents dispatch and adds `blocked` once in live polling, with no writes in preview. Repeated polls recheck blocked candidates while unrelated jobs can proceed. Closing the last target, without a manual edit to the dependent issue, removes `blocked` and allows exactly one dispatch from a current revision. Exercise both cases where label writes advance the revision and where they leave it unchanged. If a dependency opens after discovery, verify no clone or launch and then verify the job can run once cleared, even at the same revision. Lookup errors must not permit dispatch. Keep coverage for refinement, linked PR guards, and PR feedback.
- **Step 2 verification:** Configured local CI (`node --test bootstrap/factory.test.mjs` via the control workspace's `bootstrap/local-ci.mjs`) passed before committing: 157 passed, 0 failed, 0 skipped. The nine new offline cases cover both label timestamp behaviors, fresh issue revalidation, dispatch-time deferral without starving other jobs, duplicate-PR precedence, read-only preview, and lookup failures. The same configured check is rerun after committing.
- **Manual — knowledge-base diagram:** Confirm that the open-dependency decision precedes implementation, the waiting path is reconsidered, and the diagram does not mention bootstrap or Temporal details.
- **Baseline:** At `69e3110a49c6a41b5f24f63b6fc7c36a96c140a7`, configured CI passed 142 tests without dependency coverage.
- **Reassessment after step 1:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/98bb75df06c7d48f-LHzloR/task.json` from the control workspace at `90c41a3`: 148 passed, 0 failed, 0 skipped. Reviewed `discover`, `prepare`, `tick`, and the implementation diagram: none yet invokes or depicts the dependency gate, so green CI currently verifies the parser and lookup, not the acceptance criterion end to end.

## Knowledge-base updates

- [Implementation workflow](../../knowledge-base/flows/implementation.md): Add the open-dependency decision and wait/recheck path to the diagram.
- [Change log](../../knowledge-base/log.md): Record the diagram update per the [writing guide](../../knowledge-base/writing-knowledge-entries.md). The existing index entry is unchanged.
