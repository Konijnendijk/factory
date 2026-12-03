# Issue #18: Specify the GitHub webhook bridge

## Goal

Write a standalone spec for a GitHub webhook bridge that routes issue and linked pull request (PR) events to an issue-scoped Temporal workflow with Signal-With-Start. Specify the initial Temporal setup and one workflow that logs received events. This change is Markdown only: no product code, deployment or CI changes, or follow-up issue creation.

## Routing decisions

- Use the issue's repository and number for direct issue events. Cover issue and PR event families, including comments and reviews, and forward every routable action even if no workflow uses it today. Distinguish an issue comment from a PR Conversation comment in `issue_comment`.
- For a PR event, use the first GitHub-provided closing issue in the PR's repository, not the first reference overall. Skip foreign references while looking for a local one. If there are no local closing issues, skip the event; never use the PR number as a fallback. These rules follow the owner's [event clarification](https://github.com/Konijnendijk/factory/issues/18#issuecomment-7359764697) and [routing clarification](https://github.com/Konijnendijk/factory/issues/18#issuecomment-7359944086).
- Define what “first” means using GitHub's documented API semantics, including pagination and ordering assumptions. Describe when routing evaluates the link and how added, changed, and removed links affect later deliveries. Distinguish a confirmed absence of a local link from an incomplete or failed lookup. Do not infer closing links from text, arbitrary mentions, or branch names.

## Progress

- [x] Draft [the GitHub webhook bridge spec](../../specs/github-webhook-bridge.md) from the [spec template](../templates/spec.md) and follow the [writing style guide](../../knowledge-base/writing-style.md). Build on the existing Python bridge and worker skeleton design. Define the webhook event inventory and routing rules, issue workflow ID, signal payload, delivery and failure behavior, minimal Temporal configuration shared by the bridge and worker, and how the logging workflow verifies signal receipt without exposing secrets. Leave later workflow behavior and replacement of the bootstrap poller out of scope. The draft maps R1–R5 to AC1–AC6 and to future unit, integration, and end-to-end checks.
- [ ] Review the draft against the issue and both owner clarifications. Map numbered requirements to observable acceptance criteria and planned routing, failure, and GitHub-to-Temporal checks. Mark these as tests for the future implementation, not tests run by this PR. Check links and whitespace and rerun configured local CI on the completed change.

## Baseline evidence

- `factory/issue-18` started clean at `78625a3` (`task.start`), with no subsequent commits, no issue plan, and no webhook bridge spec. The [Python app skeletons spec](../../specs/python-app-skeletons.md) landed in `29af0d5` and satisfies the spec dependency. It deliberately leaves actual webhook and Temporal behavior to later work.
- `bootstrap/github.mjs` already reads GitHub GraphQL `closingIssuesReferences` for PR matching. The branch-name shortcut there is bootstrap behavior, not a bridge routing rule. The current [PR feedback](../../knowledge-base/flows/pr-comments.md) and [spec-to-issues](../../knowledge-base/flows/spec-to-issues.md) flows do not require a closing link; the proposed bridge is not a replacement for them.
- Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d2541103b593b48f-ZCKc2b/task.json` from the control workspace on the baseline: 170 passed, 0 failed, 0 skipped. The configured Node tests cover the existing bootstrap, not the proposed service.
