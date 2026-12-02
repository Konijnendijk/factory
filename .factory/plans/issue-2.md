# Issue #2: Specify the Python app skeletons

## Goal

Write a standalone specification for the Python webhook-to-Temporal bridge and Temporal worker skeletons and their local build, startup tests, and static checks. This is a `type:spec` change: describe the future implementation, without adding application code, dependencies, CI configuration, or follow-up issues.

For PR #4, address the three inline comments grouped under [review 6158008678](https://github.com/Konijnendijk/factory/pull/4#pullrequestreview-6158008678): explain why the proposed Dagger launcher exists, prefer the Python SDK if a launcher is still needed, and specify Dockerfile linting in local CI. Preserve earlier requirements. This revision is Markdown only; it does not add a launcher, dependencies, Dockerfiles, or CI configuration.

## Original progress

- [x] Authored the [Python app skeletons spec](../../specs/python-app-skeletons.md) using the [spec template](../templates/spec.md) and [spec guidance](../guidance/spec.md). It defines uv dependency management, the future Factory check transition to local Dagger, both Behave/Compose startup checks, and Python style and static verification. Each acceptance criterion and planned check links to numbered requirements.
- [x] Reviewed the original spec against the issue, the owner's clarifications, the spec template, and the existing checkout.

## Decisions

- A listening port or observed process startup is enough. Do not require a health endpoint, webhook delivery, a live Temporal connection, polling, or a workflow run.
- The future implementation replaces Factory's configured bootstrap test command with local Dagger checks that build and verify the Python skeletons. Leave the current CI setup unchanged in this spec-only change.
- Describe coding style in the spec and defer a separate knowledge-base entry to a follow-up. Exclude business functionality, unused dependencies, and continuous delivery.

## Original verification

- Starting HEAD was `ac6a6b0`, with no tracked specs or issue plan. Implementation commit `e36e444` added only the standalone Markdown spec and this plan. The Factory check configuration and bootstrap code are unchanged.
- Reviewed the requirement links in the acceptance criteria and testing plan. The spec maps the bridge TCP and worker process checks to the owner's minimum startup criteria and defines the Dagger transition and coding style without implementing them.
- After the implementation commit, reran configured local CI via `bootstrap/local-ci.mjs`: `node --test bootstrap/factory.test.mjs` passed (8 tests, 0 failures). These tests cover the existing bootstrap. The proposed Dagger, Ruff, and Behave/Compose checks were not implemented or run.

## PR #4 previous review (6117893640)

- [x] Revised the scope, requirements, design, acceptance criteria, and testing plan in the [spec](../../specs/python-app-skeletons.md). Commit `7a27688` is the only implementation commit since the review baseline (`c3f8db9`) and changes only the spec and this plan. Both minimum startup criteria and all non-goals are unchanged.

| Review request | Resolution in the spec |
| --- | --- |
| [Verify type hints statically](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743518392) | R6 requires typed app and test functions and methods. Mypy checks annotation coverage and compatibility; Ruff covers explicit special-method returns. The test plan covers missing annotations and incompatible types. |
| [Set up with Behave](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743532260) | R4 and the design define the feature and step layout, Compose lifecycle hook, startup deadlines, service diagnostics, and cleanup. |
| [Lint JSON and Markdown](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743543676) | R8 requires check-only ESLint with locked language plugins for tracked JSON and Markdown. The test plan covers malformed or duplicate-key JSON and an empty Markdown link. |
| [Expand the high-level design](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743582554) | R1, R4, and R5 map to the workspace layout, pinned tool environments, and a shared local Dagger entry point. The design covers loading the built images into a disposable daemon, checking their identities, probing them through Compose, and propagating failures. |
| [Enforce architecture with Import Linter](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743616773) | R7 defines an independence contract across the app packages. The test plan covers direct and indirect violations. |
| [Enable Ruff structural rules](https://github.com/Konijnendijk/factory/pull/4#discussion_r4743632288) | R6 sets complexity, branch, and argument limits in the shared Ruff config. The test plan includes a structural violation alongside lint and formatting deviations. |

### Verification and knowledge base

- [x] Cross-checked the revised spec against all six inline comments. Verified that the acceptance criteria and testing plan both cover R1–R8 and that their requirement links resolve. The committed review diff passed `git diff --check`.
- [x] Reran configured local CI via `bootstrap/local-ci.mjs` from the control workspace after the spec revision: `node --test bootstrap/factory.test.mjs` passed (8 tests, 0 failures). Bootstrap code and CI configuration are unchanged.
- The proposed static and smoke checks were not implemented or run. Before switching Factory's check, the future implementation must validate nested Docker and the image archive handoff.

## PR #4 previous review (6119602221)

### Implementation progress

- [x] Revised [the spec](../../specs/python-app-skeletons.md) against all nine selected comments in `598dd43`, the only implementation commit since `9c16e6e`. It changes only the spec and this plan.

| Review request | Resolution in the spec |
| --- | --- |
| [Explain the actual problem](https://github.com/Konijnendijk/factory/pull/4#discussion_r4744759021) | The provisional Node bootstrap lacks the intended Temporal and Pi setup. The skeletons and local checks are the first step, not a full integration. |
| [Stop Compose rather than removing the stack](https://github.com/Konijnendijk/factory/pull/4#discussion_r4744846905) | R4 and AC3 require `docker compose stop` and retained logs on both outcomes. The design and tests cover capture before daemon release and preservation of the original failure. |
| [Add unit and property-based test examples](https://github.com/Konijnendijk/factory/pull/4#discussion_r4744882819) | R5 and R9 require pytest and Hypothesis examples for both apps and run them in future local CI. R10 and AC9 require indexed testing best practices. |
| [Remove signature-level typing detail](https://github.com/Konijnendijk/factory/pull/4#discussion_r4744899257) | R6 drops the explicit `self` and `cls` guidance, keeps static type verification, and covers all Python test code. |
| [Rename the Compose file](https://github.com/Konijnendijk/factory/pull/4#discussion_r4744943591), [prefer defaults](https://github.com/Konijnendijk/factory/pull/4#discussion_r4744951438) | The design uses `tests/smoke/docker-compose.yaml`, normal tool discovery, and separate explicit unit and smoke paths so either suite can run independently. |
| [Clarify app image installation](https://github.com/Konijnendijk/factory/pull/4#discussion_r4744965674) | The design explains why each image uses the shared lock but installs only its own app and runtime dependencies. |
| [Prefer direct Dagger invocation](https://github.com/Konijnendijk/factory/pull/4#discussion_r4745016166) | The design spells out the Dagger command and limits the shared launcher to supplying exact tracked lint paths without Git metadata or shell-specific arguments. |
| [Explain the standard Dagger/Docker path](https://github.com/Konijnendijk/factory/pull/4#discussion_r4745074619) | The design uses Dagger's built-in image build and archive support and the pinned Docker and Compose CLI, not an unpinned Docker module. It explains the isolated image handoff and identifies compatibility checks to run before adopting it. |

### Verification and knowledge base

- [x] Reviewed `598dd43` against all nine selected comments and confirmed the previous review's requirements still apply. Checked that both tables cover R1–R10, that the requirement anchors and relative file links resolve, and that the design and planned checks agree on unit and property-based examples, Compose stop and log retention, and the local entry point.
- [x] Confirmed that the full PR diff against `ac6a6b0` changes only the spec and plan and passes `git diff --check`.
- [x] Reran the configured local CI from the control workspace after `598dd43` using `bootstrap/local-ci.mjs`: `node --test bootstrap/factory.test.mjs` passed (8 tests, 0 failures). The proposed Python and Dagger checks were not implemented or run.
- This review was complete at `abfda7c`. The future implementation must validate nested Docker, the image archive handoff, and log retention before switching Factory's check. It must also add indexed testing best practices covering unit, property-based, and smoke tests. The separate coding style entry remains follow-up work.

## PR #4 selected review (6158008678)

### Implementation progress

- [x] Commit `e522df5` revised the [spec](../../specs/python-app-skeletons.md) for all three selected comments. The review diff from `abfda7c` contains only the spec and this plan.

| Review request | Resolution in the spec |
| --- | --- |
| [Explain why `check.mjs` exists](https://github.com/Konijnendijk/factory/pull/4#discussion_r4775259642) | ESLint reads working-tree bytes for paths tracked in the local Git index. A filtered directory does not establish tracking, a committed snapshot misses local edits, and Factory passes fixed arguments without shell substitution. R8 and AC7 cover tracked files, dot directories, and exclusion of untracked files. |
| [Use the Python SDK if needed](https://github.com/Konijnendijk/factory/pull/4#discussion_r4775301517) | Replaced the proposed Node launcher with a thin `ci/check.py` entry point using the locked Dagger Python SDK. It reads the local Git index and supplies only the resulting path list and a filtered working-tree directory to the pipeline. Developers and Factory use the same command, and planned checks cover unstaged edits, newly staged files, both callers, and failure propagation. |
| [Add Dockerfile linting](https://github.com/Konijnendijk/factory/pull/4#discussion_r4775330479) | R11 and AC10 require check-only Hadolint for both app Dockerfiles. The design pins the lint image by digest. Planned static and CI checks cover both clean files, a violation in either, no rewrites, and image builds as a separate stage. |

### Verification and knowledge base

- [x] Compared the spec to all three selected comments and reviewed the diff from `abfda7c`. Both tables cover R1–R11, and the requirement anchors and relative links resolve. The full PR diff from `ac6a6b0` changes only the spec and plan and passes `git diff --check`.
- [x] Reran configured local CI from the control workspace using `bootstrap/local-ci.mjs` after `e522df5`: `node --test bootstrap/factory.test.mjs` passed (8 tests, 0 failures). The proposed Dagger, Hadolint, and Python checks were not implemented or run.
- No work remains in this spec-only review. The future implementation must validate the pinned Dagger and Docker setup, image archive handoff, and log retention before switching Factory's check. No knowledge-base changes were needed here; R10 and the separate coding style follow-up remain in place.
