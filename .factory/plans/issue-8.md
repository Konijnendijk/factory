# Issue #8: Accept `/factory` commands in PR comments

## Goal and scope

Let maintainers invoke the existing Node bootstrap PR workflows from conversation and inline review comments, including when the maintainer is the account authenticated in `gh`. Keep repository permission checks and existing PR eligibility rules. Do not change ordinary issue comments, GitHub authentication, BB workflows, or the future Python Factory.

The [owner clarification](https://github.com/Konijnendijk/factory/issues/8#issuecomment-7263445076) reserves `/factory spec-to-issues` for closed PRs and allows trailing text as with `@BOT spec-to-issues`. An edit may introduce a command before its creation window is first polled; it must not replay afterwards. Document this bootstrap feature only in `bootstrap/README.md`.

## Implementation steps

1. **Complete — Share PR command and author recognition.** Discovery and `checkedComment` use the same parser and router. The polling account can use `/factory` but not `@BOT`, and Factory-marked output is excluded from slash input. Discovery uses issue snapshots for PR labels and state regardless of comment source, including review-only PRs. The creation-time window, source-qualified job keys, write-or-higher checks, body hash, and branch guards are unchanged.
2. **Complete — Verify dispatch and publication for both workflows.** Offline tests exercise the real `prepare` and `publish` functions and GitHub permission check. The tests fake GitHub requests, Git, task writes, and publication-time CI. Importing the functions does not start the poller.
3. **Complete — Document the bootstrap commands.** `bootstrap/README.md` describes both slash forms, PR eligibility, comment sources, the exact first-token rule, shared-account use with write-or-higher access, Factory-generated comment exclusion, and unchanged `@BOT` self-filtering. It distinguishes edits before first discovery from later edits and repeated polls, which do not replay commands.
4. **Complete — Reassess before publication.** Reviewed the README against the parser, discovery, and authorization gates. Reran configured local CI from the control workspace and verified that the branch diff has no whitespace errors. No implementation work remains.

## Tests and evidence

- **Unit — command routing:** Cover leading whitespace, exact token boundaries (`/factory-extra` and mid-comment `/factory` do not match), bare slash command, open managed vs. unmanaged PRs, and closed conversion with trailing text. Assert that open PR slash conversion does not become feedback and that legacy `@BOT` routing and self-filtering stay unchanged.
- **Component — discovery with fake GitHub responses:** Cover both sources for both workflows, a review-only managed PR, ordinary issue comments, the polling account's slash and mention comments, and Factory markers. Check that overlapping API results and edits to older comments do not replay jobs, while the current body of a comment inside its creation window can be recognized. Preserve source-qualified job identity.
- **Component — dispatch and publication with faked external effects:** Both PR conversation and inline review commands from the polling account prepare with write permission. Feedback runs simulated CI, pushes to the existing branch, and updates its acknowledgement; conversion creates an issue. Below-write and Factory-marked input do not prepare or acknowledge work. After preparation, permission revocation, a new marker, a body edit that still routes, removing the feedback PR's `factory-managed` label, or reopening the conversion PR prevents publication. Keep tests in `bootstrap/factory.test.mjs`, the configured suite.
- **Baseline:** At `bbd5b30544b6900cd6d5d0c424fde239e112edfc`, discovery and `checkedComment` both filtered the polling account, and the router only accepted `@BOT`. Configured local CI passed 8 tests.
- **Checkpoint at `93b5824`:** Configured local CI passed 10 tests covering routing and discovery. The checkout was clean and `git diff --check` reported no whitespace errors.
- **Checkpoint at `3e80fb1`:** Routing, discovery, and the prepare and publish gates covered the behavior above. Configured local CI passed 42 tests; the README update remained.
- **Final review at `466da7d`:** Reviewed all three implementation commits since `task.start`. The README now matches the implemented commands, PR eligibility, shared-account setup, and edit behavior. Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/b5288a1ce311da25-fJ3Xpo/task.json` from the control workspace on the clean checkout: 42 passed, 0 failed, 0 skipped. `git diff --check` reported no whitespace errors.

## Knowledge-base updates

None. Keep the bootstrap-specific command and setup documentation in `bootstrap/README.md`, as requested by the issue owner.
