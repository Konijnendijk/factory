# Issue #18: Specify the GitHub webhook bridge

## Goal

Write a standalone spec for a GitHub webhook bridge that routes issue and linked pull request (PR) events to an issue-scoped Temporal workflow with Signal-With-Start. Specify the initial Temporal setup and one workflow that logs received events. This change is Markdown only: no product code, deployment or CI changes, or follow-up issue creation.

## Routing decisions

- Use the issue's repository and number for direct issue events. Cover issue and PR event families, including comments and reviews, and forward every routable action even if no workflow uses it today. Distinguish an issue comment from a PR Conversation comment in `issue_comment`.
- For a PR event, use the first GitHub-provided closing issue in the PR's repository, not the first reference overall. Skip foreign references while looking for a local one. If there are no local closing issues, skip the event; never use the PR number as a fallback. These rules follow the owner's [event clarification](https://github.com/Konijnendijk/factory/issues/18#issuecomment-7359764697) and [routing clarification](https://github.com/Konijnendijk/factory/issues/18#issuecomment-7359944086).
- Define what “first” means using GitHub's documented API semantics, including pagination and ordering assumptions. Describe when routing evaluates the link and how added, changed, and removed links affect later deliveries. Distinguish a confirmed absence of a local link from an incomplete or failed lookup. Do not infer closing links from text, arbitrary mentions, or branch names.

## Progress

- [x] Draft [the GitHub webhook bridge spec](../../specs/github-webhook-bridge.md) from the [spec template](../templates/spec.md) and follow the [writing style guide](../../knowledge-base/writing-style.md). Build on the existing Python bridge and worker skeleton design. Define the webhook event inventory and routing rules, issue workflow ID, signal payload, delivery and failure behavior, minimal Temporal configuration shared by the bridge and worker, and how the logging workflow verifies signal receipt without exposing secrets. Leave later workflow behavior and replacement of the bootstrap poller out of scope. The draft maps R1–R5 to AC1–AC6 and to future unit, integration, and end-to-end checks.
- [x] Review the draft against the issue, both owner clarifications, the spec template, and the Python skeletons spec. Confirm the requirements map to acceptance criteria and planned tests. Check links and whitespace and rerun configured local CI.

The bridge, worker, and their planned tests are future implementation work.

## PR #37 feedback: Architecture diagrams

**Goal:** Address the [triggering Conversation comment](https://github.com/Konijnendijk/factory/pull/37#issuecomment-7391840879) by making the bridge architecture and routing easier to understand without changing the design or scope.

- [x] Added fenced `plantuml` component and sequence diagrams under **High Level Design** in [the spec](../../specs/github-webhook-bridge.md), following the [spec template](../templates/spec.md). The component view shows GitHub, the Python bridge, the Temporal server and task queue, and the worker's metadata-only logging workflow. The sequence view shows authenticated intake, direct issue routing, fresh PR closing-issue lookup, and the shared issue-scoped Signal-With-Start path.
- [x] Rendered both diagrams to PNG with PlantUML 1.2025.4 and visually checked labels, arrows, and branches against R1–R5 and the design prose. The first same-repository match routes to the workflow; confirmed absence returns `204` and lookup failure returns `503`, neither sending a signal. A routed delivery returns `202` only after Temporal accepts the signal, without waiting for the worker.
- [x] Checked 19 local Markdown links and anchors. `git diff --check` passed, and configured local CI on the revised spec passed before commit: 170 passed, 0 failed, 0 skipped. The bootstrap tests do not exercise the proposed bridge. No product code, CI configuration, or knowledge-base changes were needed.

### Feedback final review

- Reviewed commit `25b3f8e` against the triggering comment and the existing design. The two diagrams clarify component responsibilities and delivery paths without changing the routing or acknowledgment rules. No work remains for this feedback request.
- The implementation step rendered and visually checked both diagrams. Final review checked all 19 relative Markdown links and anchors and ran `git diff --check` against the feedback baseline. The configured local CI rerun passed: 170 passed, 0 failed, 0 skipped. The bootstrap suite does not render the diagrams or exercise the proposed bridge.

### Feedback baseline evidence

- The checkout started clean at `68378a2` (`task.start` for this feedback run), with no commits after that point. The original spec commit `da412fb` and its review are already on the branch. At baseline, High Level Design had prose and tables but no architecture diagram.
- The configured local CI command for this feedback run passed at `68378a2`: 170 bootstrap tests passed, 0 failed, 0 skipped. The baseline branch diff passes `git diff --check`. The bootstrap tests do not render diagrams or exercise the planned bridge.

## Baseline evidence

- `factory/issue-18` started clean at `78625a3` (`task.start`), with no subsequent commits, no issue plan, and no webhook bridge spec. The [Python app skeletons spec](../../specs/python-app-skeletons.md) landed in `29af0d5` and satisfies the spec dependency. It deliberately leaves actual webhook and Temporal behavior to later work.
- `bootstrap/github.mjs` already reads GitHub GraphQL `closingIssuesReferences` for PR matching. The branch-name shortcut there is bootstrap behavior, not a bridge routing rule. The current [PR feedback](../../knowledge-base/flows/pr-comments.md) and [spec-to-issues](../../knowledge-base/flows/spec-to-issues.md) flows do not require a closing link; the proposed bridge is not a replacement for them.
- Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d2541103b593b48f-ZCKc2b/task.json` from the control workspace on the baseline: 170 passed, 0 failed, 0 skipped. The configured Node tests cover the existing bootstrap, not the proposed service.

## Final review evidence

- Reviewed the Markdown-only implementation commit `da412fb`. R1 and AC1 cover routable issue and PR events, including comments and reviews. R2 and AC2–AC3 cover the first same-repository closing issue, pagination, lookup failure versus confirmed absence, and link changes. R3–R5 and AC4–AC6 cover issue-scoped Signal-With-Start, delivery outcomes, initial Temporal setup, and the logging workflow. The testing plan includes unit, integration, end-to-end, and sandbox checks for the future implementation; none were run for this spec change.
- Checked the event inventory and routing fields against the linked GitHub webhook reference, the closing-issue connection against GitHub's GraphQL reference, and Signal-With-Start against the Temporal Python SDK and API documentation. The spec leaves live GitHub App access and payload behavior for the planned sandbox check.
- Verified all relative Markdown links and heading anchors in the spec and plan. `git diff --check` passed. Reran the configured local CI command from the control workspace on the completed spec: 170 passed, 0 failed, 0 skipped.
