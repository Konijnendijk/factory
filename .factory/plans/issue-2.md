# Issue #2: Specify the Python app skeletons

## Goal

Write a standalone specification for the Python webhook-to-Temporal bridge and Temporal worker skeletons and their local build, startup tests, and static checks. This is a `type:spec` change: describe the future implementation, without adding application code, dependencies, CI configuration, or follow-up issues.

## Progress

- [x] Authored the [Python app skeletons spec](../../specs/python-app-skeletons.md) using the [spec template](../templates/spec.md) and [spec guidance](../guidance/spec.md). It defines uv dependency management, the future Factory check transition to local Dagger, both Behave/Compose startup checks, and Python style and static verification. Each acceptance criterion and planned check links to numbered requirements.
- The implementation commit contains only the spec and this plan. Run configured local CI after committing and report the result in the workflow summary for review.

## Decisions to capture

- A listening port or observed process startup is enough. Do not require a health endpoint, webhook delivery, a live Temporal connection, polling, or a workflow run.
- The future implementation replaces Factory's configured bootstrap test command with local Dagger checks that build and verify the Python skeletons. Leave the current CI setup unchanged in this spec-only change.
- Describe coding style in the spec and defer a separate knowledge-base entry to a follow-up. Exclude business functionality, unused dependencies, and continuous delivery.

## Evidence and final review

- Starting HEAD is `ac6a6b0`. No commits since `task.start`, no existing tracked specs or issue plan, and the checkout was clean before creating this plan.
- Baseline configured local CI passed: `node --test bootstrap/factory.test.mjs` (8 passed, 0 failed), run via `bootstrap/local-ci.mjs`. These tests cover the existing bootstrap, not the proposed Python checks.
- After the implementation step, review the spec against the issue, owner clarification, template, and checkout; confirm the change is Markdown-only; rerun configured local CI before marking the task ready.
