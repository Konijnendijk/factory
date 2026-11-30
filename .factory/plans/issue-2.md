# Issue #2: Specify the Python app skeletons

## Goal

Write a standalone specification for the Python webhook-to-Temporal bridge and Temporal worker skeletons and their local build, startup tests, and static checks. This is a `type:spec` change: describe the future implementation, without adding application code, dependencies, CI configuration, or follow-up issues.

For PR #4, revise the spec to address the six inline comments grouped under [review 6117893640](https://github.com/Konijnendijk/factory/pull/4#pullrequestreview-6117893640). The deliverable is still Markdown only; the requirements below describe future implementation.

## Original progress

- [x] Authored the [Python app skeletons spec](../../specs/python-app-skeletons.md) using the [spec template](../templates/spec.md) and [spec guidance](../guidance/spec.md). It defines uv dependency management, the future Factory check transition to local Dagger, both Behave/Compose startup checks, and Python style and static verification. Each acceptance criterion and planned check links to numbered requirements.
- [x] Reviewed the spec against the issue, the owner's clarifications, the spec template, and the existing checkout. No requirements or CI fixes remain for this spec-only change.

## Decisions

- A listening port or observed process startup is enough. Do not require a health endpoint, webhook delivery, a live Temporal connection, polling, or a workflow run.
- The future implementation replaces Factory's configured bootstrap test command with local Dagger checks that build and verify the Python skeletons. Leave the current CI setup unchanged in this spec-only change.
- Describe coding style in the spec and defer a separate knowledge-base entry to a follow-up. Exclude business functionality, unused dependencies, and continuous delivery.

## Original verification

- Starting HEAD was `ac6a6b0`, with no tracked specs or issue plan. Implementation commit `e36e444` added only the standalone Markdown spec and this plan. The Factory check configuration and bootstrap code are unchanged.
- Reviewed the requirement links in the acceptance criteria and testing plan. The spec maps the bridge TCP and worker process checks to the owner's minimum startup criteria and defines the Dagger transition and coding style without implementing them.
- After the implementation commit, reran configured local CI via `bootstrap/local-ci.mjs`: `node --test bootstrap/factory.test.mjs` passed (8 tests, 0 failures). These tests cover the existing bootstrap. The proposed Dagger, Ruff, and Behave/Compose checks were not implemented or run.

## PR #4 review progress

- [x] Revised the scope, requirements, design, acceptance criteria, and testing plan in the [spec](../../specs/python-app-skeletons.md). Preserved both minimum startup criteria and all non-goals. This change contains only the spec and this plan.

| Review request | Resolution in the spec |
| --- | --- |
| [Verify type hints statically](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743518392) | R6 requires typed app and test functions and methods. Mypy checks annotation coverage and compatibility; Ruff covers explicit special-method returns. The test plan covers missing annotations and incompatible types. |
| [Set up with Behave](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743532260) | R4 and the design define the feature and step layout, Compose lifecycle hook, startup deadlines, service diagnostics, and cleanup. |
| [Lint JSON and Markdown](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743543676) | R8 requires check-only ESLint with locked language plugins for tracked JSON and Markdown. The test plan covers malformed or duplicate-key JSON and an empty Markdown link. |
| [Expand the high-level design](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743582554) | R1, R4, and R5 map to the workspace layout, pinned tool environments, and a shared local Dagger entry point. The design covers loading the built images into a disposable daemon, checking their identities, probing them through Compose, and propagating failures. |
| [Enforce architecture with Import Linter](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743616773) | R7 defines an independence contract across the app packages. The test plan covers direct and indirect violations. |
| [Enable Ruff structural rules](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743632288) | R6 sets complexity, branch, and argument limits in the shared Ruff config. The test plan includes a structural violation alongside lint and formatting deviations. |

### Verification and knowledge base

- [x] Cross-checked the revised spec against all six comments. Validated the requirement links in the acceptance criteria and testing plan: both cover R1–R8, with clean and negative verification cases. The working diff passed `git diff --check`.
- Run the configured local CI after committing and report the outcome in the workflow result. It checks the existing Node bootstrap. The proposed static and smoke checks are not implemented or run in this PR. The implementation must validate the nested Docker and image archive handoff before switching Factory's check.
- Knowledge-base updates: none for this PR. Keep the separate coding style entry as follow-up work.

### Review baseline

- This review run started at `c3f8db9` (`task.start`). The checkout was clean with no commits after that point; the PR diff still contained only this plan and the standalone spec. The review requires new spec text; existing mentions of Behave and Ruff do not fully address it.
- Ran the configured `bootstrap/local-ci.mjs` invocation from the control workspace on the review baseline: `node --test bootstrap/factory.test.mjs` passed (8 tests, 0 failures). Rerun after the spec revision.
