# Issue #8: Accept `/factory` commands in PR comments

## Goal and scope

Let maintainers invoke the existing Node bootstrap PR workflows from conversation and inline review comments, including when the maintainer is the account authenticated in `gh`. Keep repository permission checks and existing PR eligibility rules. Do not change ordinary issue comments, GitHub authentication, BB workflows, or the future Python Factory.

The [owner clarification](https://github.com/Konijnendijk/factory/issues/8#issuecomment-7263445076) reserves `/factory spec-to-issues` for closed PRs and allows trailing text as with `@BOT spec-to-issues`. An edit may introduce a command before its creation window is first polled; it must not replay afterwards. Document this bootstrap feature only in `bootstrap/README.md`.

## Implementation steps

1. **Complete — Share PR command and author recognition.** Discovery and `checkedComment` use the same parser and router. The polling account can use `/factory` but not `@BOT`, and Factory-marked output is excluded from slash input. Discovery uses issue snapshots for PR labels and state regardless of comment source, including review-only PRs. The creation-time window, source-qualified job keys, write-or-higher checks, body hash, and branch guards are unchanged.
2. **Verify both workflows across the dispatch and publication boundaries.** Add offline regression tests against the actual gates using fakes for external side effects; never launch the live poller or use live GitHub writes. Cover authorized same-account slash commands, rejected authors and generated comments, and rechecks after dispatch. Document both slash forms, shared-account vs. dedicated-account usage, and polling edit behavior in `bootstrap/README.md`. Run the configured CI and record the results here.
3. **Reassess before publication.** Review commits since `task.start` against the acceptance criteria and rerun configured local CI from the control workspace. Ensure the final plan is committed and the task checkout is clean.

## Tests and evidence

- **Unit — command routing:** Cover leading whitespace, exact token boundaries (`/factory-extra` and mid-comment `/factory` do not match), bare slash command, open managed vs. unmanaged PRs, and closed conversion with trailing text. Assert that open PR slash conversion does not become feedback and that legacy `@BOT` routing and self-filtering stay unchanged.
- **Component — discovery with fake GitHub responses:** Cover both sources for both workflows, a review-only managed PR, ordinary issue comments, the polling account's slash and mention comments, and Factory markers. Check that overlapping API results and edits to older comments do not replay jobs, while the current body of a comment inside its creation window can be recognized. Preserve source-qualified job identity.
- **Component — dispatch and publication with faked external effects:** Exercise both workflow gates with the authenticated author, and assert neither advances for below-write permissions or Factory-marked input. Cover permission revocation, a changed body, and changed PR eligibility at publication. Keep tests in `bootstrap/factory.test.mjs`, the configured suite.
- **Baseline:** At `bbd5b30544b6900cd6d5d0c424fde239e112edfc`, discovery and `checkedComment` both filtered the polling account, and the router only accepted `@BOT`. Configured local CI passed 8 tests.
- **Step 1:** Added parser and discovery regressions for both comment sources and the legacy mention behavior. Ran `node --test bootstrap/factory.test.mjs` in the task checkout before committing: 10 passed, 0 failed. Dispatch and publication gate tests remain in step 2.

## Knowledge-base updates

None. Keep the bootstrap-specific command and setup documentation in `bootstrap/README.md`, as requested by the issue owner.
