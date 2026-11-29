# Issue #2: Specify the Python app skeletons

## Goal

Write a standalone specification for the Python webhook-to-Temporal bridge and Temporal worker skeletons and their local build, startup tests, and static checks. This is a `type:spec` change: describe the future implementation, without adding application code, dependencies, CI configuration, or follow-up issues.

## Progress

- [x] Authored the [Python app skeletons spec](../../specs/python-app-skeletons.md) using the [spec template](../templates/spec.md) and [spec guidance](../guidance/spec.md). It defines uv dependency management, the future Factory check transition to local Dagger, both Behave/Compose startup checks, and Python style and static verification. Each acceptance criterion and planned check links to numbered requirements.
- [x] Reviewed the spec against the issue, the owner's clarifications, the spec template, and the existing checkout. No requirements or CI fixes remain for this spec-only change.

## Decisions

- A listening port or observed process startup is enough. Do not require a health endpoint, webhook delivery, a live Temporal connection, polling, or a workflow run.
- The future implementation replaces Factory's configured bootstrap test command with local Dagger checks that build and verify the Python skeletons. Leave the current CI setup unchanged in this spec-only change.
- Describe coding style in the spec and defer a separate knowledge-base entry to a follow-up. Exclude business functionality, unused dependencies, and continuous delivery.

## Evidence and final review

- Starting HEAD was `ac6a6b0`, with no tracked specs or issue plan. Implementation commit `e36e444` added only the standalone Markdown spec and this plan. The Factory check configuration and bootstrap code are unchanged.
- Reviewed the requirement links in the acceptance criteria and testing plan. The spec maps the bridge TCP and worker process checks to the owner's minimum startup criteria and defines the Dagger transition and coding style without implementing them.
- After the implementation commit, reran configured local CI via `bootstrap/local-ci.mjs`: `node --test bootstrap/factory.test.mjs` passed (8 tests, 0 failures). These tests cover the existing bootstrap. The proposed Dagger, Ruff, and Behave/Compose checks were not implemented or run.
