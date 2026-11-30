# Python app skeletons

## Problem and intended outcome

Factory currently verifies its Node bootstrap. Before adding webhook handling or Temporal workflows, it needs two runnable Python entry points and a repeatable local check that builds both apps, verifies that they start, and checks the source and documentation.

## Scope and non-goals

This spec covers the webhook-to-Temporal bridge and Temporal worker skeletons, uv dependency management, local Dagger CI, startup tests with Behave and Docker Compose, Python style, typing and import boundaries, and JSON and Markdown linting.

The skeletons do not accept or forward webhooks, connect to Temporal, poll for work, or run workflows or activities. Do not add unused dependencies, a live Temporal service, or a bridge health endpoint for these checks. Hosted CI and continuous delivery are out of scope. Publish a separate coding style entry in the knowledge base as follow-up work; this spec defines the initial style rules.

## Requirements and constraints

### R1. uv dependency management

Use a uv workspace with a root `pyproject.toml` and one committed `uv.lock`. Declare the supported Python version and each app's runtime dependencies. Both the image builds and the verification runner must use the committed resolution and fail if the lock is missing or stale. Keep development and test tools in a separate dependency group that is not installed in the app images. Add runtime dependencies only when the skeletons use them.

### R2. Bridge startup

Provide a runnable Python entry point for the bridge that listens on a documented TCP port. A TCP connection to the bridge in the Compose test environment is sufficient; no application request or response is required.

### R3. Worker startup

Provide a runnable Python entry point for the Temporal worker skeleton. The worker process must start and stay running long enough for the smoke check to observe it. A running process is sufficient; it must not require a Temporal server.

### R4. Compose smoke tests

Use Behave to define and run one startup scenario per app and to manage the lifecycle of the Compose test stack. Run the exact app images built by the current check. Bound each startup wait and fail if the service exits before passing or misses its deadline. Report the failing service and its diagnostics, and tear down the stack on success and failure.

### R5. Local Dagger CI

Provide one documented local entry point for developers and Factory. Use Dagger to verify locks, run static checks, build both app images, and run both Behave scenarios in an isolated Docker environment. A failure in any required stage must make the entry point exit nonzero. In the future implementation, replace the Node bootstrap test command in [Factory's configured checks](../.factory/config.json) with this entry point. Do not add hosted CI or require deployment credentials.

### R6. Python style and static verification

Follow PEP 8 naming conventions and use absolute imports across packages. Require parameter and return annotations on functions and methods in both apps and the Python smoke-test code, including Behave steps and hooks. Leave implicit `self` and `cls` parameters unannotated. Configure mypy with `disallow_untyped_defs` to reject missing or incomplete annotations and check type compatibility. Enable Ruff `ANN204` to require explicit return annotations on special methods, including `__init__`. Do not suppress missing-import diagnostics globally.

Use shared Ruff lint and format settings for the same Python sources. In addition to naming and import order, enable `C901` (complexity limit of 10), `PLR0912` (at most 12 branches), and `PLR0913` (at most 5 arguments, under Ruff's counting rules). Run both Ruff checks without fixing files. Document any narrowly scoped rule exceptions in the shared configuration.

### R7. Python import boundaries

Configure Import Linter with both app packages as roots. An `independence` contract must forbid either `factory_bridge` or `factory_worker` from importing the other, including indirect imports through modules in the checked graph. Do not create shared layers solely for the skeletons. A broken contract must fail CI.

### R8. JSON and Markdown linting

Use one ESLint invocation with the `@eslint/json` and `@eslint/markdown` language plugins to lint tracked `.json` and `.md` files, including files in dot directories. Check JSON syntax and reject duplicate keys. Check GitHub Flavored Markdown, including YAML front matter handling, and reject empty links. Treat findings as errors and do not rewrite files.

## Acceptance criteria

| Criterion | Observable outcome | Requirements |
| --- | --- | --- |
| AC1 | A fresh checkout can install from the committed Python lock. A missing or stale lock fails verification. App images contain only the selected app and its runtime dependencies, not verification tools. | [R1](#r1-uv-dependency-management) |
| AC2 | The bridge Behave scenario opens a TCP connection to the bridge from the Compose network, and the worker scenario observes the worker entry-point process running. Neither needs a webhook or Temporal service. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC3 | An unavailable bridge port or an early worker exit fails the relevant scenario within its startup deadline with service diagnostics. Behave removes the test stack on success and failure. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC4 | Factory and developers use the same local entry point. It checks locks, runs the static checks, builds both app images, and runs both smoke scenarios against those exact images without pushing or pulling the app images. Any required stage failure returns a nonzero status. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification), [R7](#r7-python-import-boundaries), [R8](#r8-json-and-markdown-linting) |
| AC5 | Shared Ruff checks reject lint, structure, and format violations in the apps and Python test code. Mypy rejects missing annotations and incompatible types. The checks do not rewrite files. | [R6](#r6-python-style-and-static-verification) |
| AC6 | Import Linter accepts the independent packages and rejects an import path between them in either direction. | [R7](#r7-python-import-boundaries) |
| AC7 | The shared ESLint check accepts clean tracked JSON and Markdown. Malformed JSON, a duplicate JSON key, or an empty Markdown link fails verification without rewriting files. | [R8](#r8-json-and-markdown-linting) |

## High Level Design

### Directory layout

| Path | Purpose |
| --- | --- |
| `pyproject.toml`, `uv.lock` | Root uv workspace and shared verification group; Ruff, mypy, and Import Linter configuration. |
| `apps/bridge/` | App manifest, `src/factory_bridge/` with a runnable entry point, and a Dockerfile. |
| `apps/worker/` | App manifest, `src/factory_worker/` with a runnable entry point, and a Dockerfile. |
| `tests/smoke/compose.yaml` | Bridge and worker test services and an on-demand TCP probe. |
| `tests/smoke/features/` | Startup feature file, Compose lifecycle in `environment.py`, and Python step definitions in `steps/`. |
| `ci/check.mjs`, `ci/dagger/` | Shared local launcher and a Dagger module exposing `check`. |
| `ci/lint/` | ESLint configuration, Node package manifest, and npm lockfile. |

### Dependencies and static checks

Use the repository root as the build context for both Dockerfiles so they can read the workspace manifests and lock. Each Dockerfile uses a locked sync for its selected workspace member with default dependency groups disabled; the runtime image contains that member, not the other app or test tools.

Install both packages and the `verify` group in the Python check environment with `uv sync --locked --all-packages --group verify`. The group includes Ruff, mypy, Import Linter, and Behave. After the locked sync, run `uv run --no-sync ruff check apps tests/smoke`, `uv run --no-sync ruff format --check apps tests/smoke`, `uv run --no-sync mypy apps tests/smoke`, and `uv run --no-sync lint-imports` from the repository root. Install ESLint and both plugins with `npm ci` in `ci/lint/`. Run that ESLint binary from the repository root with the shared config, the tracked JSON and Markdown paths from the launcher, and `--max-warnings=0`, without `--fix`.

Commit the Python, uv, Node, Docker/Compose and Dagger version pins with the CI configuration. Pin build and runner base images by digest and document the compatible Dagger CLI and engine version. Do not install unpinned tools on demand during verification.

### Dagger and Compose execution

1. Run `node ci/check.mjs` from the repository root. The launcher gets the tracked lint paths with `git ls-files -z -- '*.json' '*.md'`, passes them to Dagger as data, and invokes the `check` function with the checkout source (for example, `dagger call -m ./ci/dagger check --source=.` with the lint manifest argument). Do not pass Git metadata, local Factory state, or environment caches into the build. In the future, Factory calls `node ci/check.mjs` and propagates its exit status.
2. Dagger first verifies the locks and runs static checks in pinned tool environments. On success, build both Dockerfiles as single-platform container artifacts. Pass Docker-loadable archives of those artifacts to the smoke runner. A build or static failure stops the run before smoke testing.
3. Use a runner with the locked Python verification environment, pinned Docker client, and Compose plugin. Bind it to a disposable Docker-in-Docker service. Give only the nested daemon the privileges it needs and keep its API on the private Dagger service network. Do not mount the host Docker socket or publish the daemon port to the host. Load the archives into that daemon, verify each loaded image ID against its archive's image configuration digest, and pass unique per-run tags for those IDs to Compose. Disable app image builds and pulls in the smoke run. This handoff needs no app image registry.
4. From the repository root in the runner, invoke `uv run --no-sync behave tests/smoke/features`. A Behave `before_all` hook assigns a unique Compose project name and registers cleanup before resources are created. Each scenario starts its service using the shared Compose file on the project network. The bridge steps retry a TCP connection from a one-shot probe on that network using the `bridge` service name and documented port. The probe reuses the loaded bridge image with its entry point overridden. The worker steps inspect the worker container via the same daemon and check that its foreground Python entry point remains running for a short observation window with restarts disabled. Give both checks documented deadlines, bound each probe and Compose operation by the remaining time, and reject early exits. No host port is required.
5. On a smoke failure, collect the affected service's status and logs before cleanup. Run `docker compose down --volumes --remove-orphans` from the registered cleanup on both success and failure, preserving the original failure and reporting cleanup failures. Dagger releases the disposable daemon at the end of the run. The launcher forwards the failing status for lock, static, build, smoke, or cleanup failures.

## Testing plan

These checks apply to the future implementation. This spec-only change does not add or run them.

| Check | Level | What to verify | Requirements |
| --- | --- | --- | --- |
| Locked install | Build check | Install from the lock in a clean checkout. Test a missing and a stale Python lock separately. Confirm neither app image contains verification tools or the other app. | [R1](#r1-uv-dependency-management) |
| Ruff | Static check | Verify clean sources pass. Separately introduce an unsorted import, a function exceeding a structural limit, and a format deviation. Each fails without changing source. | [R6](#r6-python-style-and-static-verification) |
| Mypy | Static check | Verify typed code passes. Separately remove a required annotation and introduce an incompatible return type; each fails. Include a negative case in a smoke-test step or hook. | [R6](#r6-python-style-and-static-verification) |
| Import Linter | Static check | Verify both packages pass when independent. Check direct cross-package imports in both directions and an indirect import via a module in the graph; each breaks the contract. | [R7](#r7-python-import-boundaries) |
| ESLint | Static check | Verify clean tracked JSON and Markdown pass, including dot-directory files and Markdown with YAML front matter. Separately introduce invalid JSON, a duplicate key, and an empty Markdown link. Each fails without rewriting files. | [R8](#r8-json-and-markdown-linting) |
| Bridge starts | End-to-end smoke | Connect from the Compose network without sending a webhook. With the port unavailable, confirm a bounded failure with bridge diagnostics. | [R2](#r2-bridge-startup), [R4](#r4-compose-smoke-tests) |
| Worker starts | End-to-end smoke | Observe the worker running without a Temporal service. Force the worker to exit before passing and confirm a bounded failure with worker diagnostics. | [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| Dagger and Factory | CI integration | Run the same launcher directly and through Factory. Verify stage ordering, both scenarios, and that running service image IDs match the current build archives in a fresh daemon with app image pulls disabled. Verify that lock, static, build, smoke, and cleanup failures propagate, and check that Compose resources are removed after both successful and failed smoke runs. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification), [R7](#r7-python-import-boundaries), [R8](#r8-json-and-markdown-linting) |

## Dependencies, risks and open decisions

The host needs Git, the supported Node and Dagger CLI versions, and a Docker-backed Dagger engine capable of running a privileged nested Docker service. Compose runs inside Dagger, not on the host. Restrict this entry point to trusted local checkouts. The nested daemon and image handoff are proposed, not verified by this spec: validate that the pinned engine supports the nested daemon and that its Docker version loads the Dagger archives for the supported platform. Document the supported setup, including any Docker Desktop constraints, before switching Factory's check. Fetching pinned tool images or dependencies may still require network access; the smoke run must not fetch app images.
