# Python app skeletons

## Problem and intended outcome

Factory relies on a provisional Node bootstrap workflow and does not yet have its intended Temporal and Pi setup. The first step is to establish runnable Python skeletons for the webhook-to-Temporal bridge and Temporal worker, with repeatable local checks that build, start, and verify both apps.

## Scope and non-goals

This spec covers the two skeletons, uv dependency management, local Dagger CI, unit and property-based test examples, startup tests with Behave and Docker Compose, Python style, typing and import boundaries, and JSON and Markdown linting. The full Temporal and Pi integration is out of scope.

The skeletons do not accept or forward webhooks, connect to Temporal, poll for work, or run workflows or activities. Do not add unused dependencies, a live Temporal service, or a bridge health endpoint for these checks. Hosted CI and continuous delivery are out of scope. Publish a separate coding style entry in the knowledge base as follow-up work; this spec defines the initial style rules.

## Requirements and constraints

### R1. uv dependency management

Use a uv workspace with a root `pyproject.toml` and one committed `uv.lock`. Declare the supported Python version and each app's runtime dependencies. Both the image builds and the verification runner must use the committed resolution and fail if the lock is missing or stale. Keep development and test tools in a separate dependency group that is not installed in the app images. Add runtime dependencies only when the skeletons use them.

### R2. Bridge startup

Provide a runnable Python entry point for the bridge that listens on a documented TCP port. A TCP connection to the bridge in the Compose test environment is sufficient; no application request or response is required.

### R3. Worker startup

Provide a runnable Python entry point for the Temporal worker skeleton. The worker process must start and stay running long enough for the smoke check to observe it. A running process is sufficient; it must not require a Temporal server.

### R4. Compose smoke tests

Use Behave to define and run one startup scenario per app and to manage the Compose test stack. Run the exact app images built by the current check. Bound each startup wait and fail if the service exits before passing or misses its deadline. Report the failing service and its diagnostics. Stop the stack on success and failure without removing its resources. Make the logs available after the check ends.

### R5. Local Dagger CI

Provide one documented local entry point for developers and Factory. Use Dagger to verify locks, run static checks and the Python unit suite, build both app images, and run both Behave scenarios in an isolated Docker environment. A failure in any required stage must make the entry point exit nonzero. In the future implementation, replace the Node bootstrap test command in [Factory's configured checks](../.factory/config.json) with this entry point. Do not add hosted CI or require deployment credentials.

### R6. Python style and static verification

Follow PEP 8 naming conventions and use absolute imports across packages. Require parameter and return annotations on functions and methods in both apps and all Python test code, including Behave steps and hooks. Configure mypy with `disallow_untyped_defs` to reject missing or incomplete annotations and check type compatibility. Enable Ruff `ANN204` to require explicit return annotations on special methods, including `__init__`. Do not suppress missing-import diagnostics globally.

Use shared Ruff lint and format settings for the same Python sources. In addition to naming and import order, enable `C901` (complexity limit of 10), `PLR0912` (at most 12 branches), and `PLR0913` (at most 5 arguments, under Ruff's counting rules). Run both Ruff checks without fixing files. Document any narrowly scoped rule exceptions in the shared configuration.

### R7. Python import boundaries

Configure Import Linter with both app packages as roots. An `independence` contract must forbid either `factory_bridge` or `factory_worker` from importing the other, including indirect imports through modules in the checked graph. Do not create shared layers solely for the skeletons. A broken contract must fail CI.

### R8. JSON and Markdown linting

Use one ESLint invocation with the `@eslint/json` and `@eslint/markdown` language plugins to lint tracked `.json` and `.md` files, including files in dot directories. Check JSON syntax and reject duplicate keys. Check GitHub Flavored Markdown, including YAML front matter handling, and reject empty links. Treat findings as errors and do not rewrite files.

### R9. Unit and property-based tests

Use pytest for unit tests and Hypothesis for property-based tests. For each app, provide at least one runnable example of a fixed-input unit test and one runnable example that checks a property over generated inputs. Use deterministic code that can run without Docker, network services, or a Temporal server; do not add application behavior just to give the examples something to test.

### R10. Testing best practices

Add an indexed knowledge-base entry that explains when to use unit, property-based, and smoke tests, where to put them, and how to run them and the full local check. Follow the [knowledge-base writing guide](../knowledge-base/writing-knowledge-entries.md).

## Acceptance criteria

| Criterion | Observable outcome | Requirements |
| --- | --- | --- |
| AC1 | A fresh checkout can install from the committed Python lock. A missing or stale lock fails verification. App images contain only the selected app and its runtime dependencies, not verification tools. | [R1](#r1-uv-dependency-management) |
| AC2 | The bridge Behave scenario opens a TCP connection to the bridge from the Compose network, and the worker scenario observes the worker entry-point process running. Neither needs a webhook or Temporal service. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC3 | An unavailable bridge port or an early worker exit fails the relevant scenario within its startup deadline with service diagnostics. On success and failure, Behave stops the stack without removing it, and the runner makes the logs available after the check. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC4 | Factory and developers use the same local entry point. It checks locks, runs the static checks and unit suite, builds both app images, and runs both smoke scenarios against those exact images without pushing or pulling the app images. Any required stage failure returns a nonzero status. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification), [R7](#r7-python-import-boundaries), [R8](#r8-json-and-markdown-linting), [R9](#r9-unit-and-property-based-tests) |
| AC5 | Shared Ruff checks reject lint, structure, and format violations in the apps and Python test code. Mypy rejects missing annotations and incompatible types. The checks do not rewrite files. | [R6](#r6-python-style-and-static-verification) |
| AC6 | Import Linter accepts the independent packages and rejects an import path between them in either direction. | [R7](#r7-python-import-boundaries) |
| AC7 | The shared ESLint check accepts clean tracked JSON and Markdown. Malformed JSON, a duplicate JSON key, or an empty Markdown link fails verification without rewriting files. | [R8](#r8-json-and-markdown-linting) |
| AC8 | The unit suite discovers and runs a fixed-input example and a Hypothesis property for each app without Docker or external services. | [R9](#r9-unit-and-property-based-tests) |
| AC9 | The knowledge-base index links to testing best practices covering test selection, layout, and commands. | [R10](#r10-testing-best-practices) |

## High Level Design

### Directory layout

| Path | Purpose |
| --- | --- |
| `pyproject.toml`, `uv.lock` | Root uv workspace and `dev` dependency group; Ruff, mypy, and Import Linter configuration. |
| `apps/bridge/` | App manifest, `src/factory_bridge/` with a runnable entry point, and a Dockerfile. |
| `apps/worker/` | App manifest, `src/factory_worker/` with a runnable entry point, and a Dockerfile. |
| `tests/unit/` | Pytest `test_*.py` files and Hypothesis examples for both apps. |
| `tests/smoke/docker-compose.yaml` | Bridge and worker test services and an on-demand TCP probe. |
| `tests/smoke/features/` | Behave feature file, Compose lifecycle in `environment.py`, and step definitions in `steps/`. |
| `dagger.json` | Root Dagger module configuration. Use the SDK layout generated by `dagger init` for the module exposing `check`. |
| `ci/check.mjs` | Thin launcher that supplies tracked lint paths to the Dagger CLI. |
| `eslint.config.mjs`, `package.json`, `package-lock.json` | Root ESLint configuration and locked lint dependencies. |

Keep each tool's normal discovery conventions. The explicit `tests/unit` and `tests/smoke/features` paths let the unit suite run without starting the smoke stack. Run Compose from `tests/smoke` so it finds `docker-compose.yaml` by default.

### Dependencies and static checks

Both Dockerfiles build from the repository root so uv can read the workspace manifests and the shared `uv.lock`. The lock fixes dependency versions for the whole workspace; it does not mean every image installs every dependency. Each build installs only its own app and the locked versions of the packages it needs at runtime. The other app and development tools are unnecessary in that image and stay out of it.

In the Python check environment, run `uv sync --locked --all-packages` to install both apps and the `dev` group, which contains Ruff, mypy, Import Linter, pytest, Hypothesis, and Behave. Run these commands from the repository root:

```sh
uv run --no-sync ruff check apps tests
uv run --no-sync ruff format --check apps tests
uv run --no-sync mypy apps tests
uv run --no-sync lint-imports
uv run --no-sync pytest tests/unit
```

Install ESLint and both plugins with `npm ci` at the repository root. Run the installed ESLint binary once from the same directory with the tracked JSON and Markdown paths supplied by the launcher and `--max-warnings=0`, without `--fix`.

Commit the Python, uv, Node, Docker/Compose and Dagger version pins with the CI configuration. Pin build and runner base images by digest and document the compatible Dagger CLI and engine version. Do not install unpinned tools on demand during verification.

### Dagger and Compose execution

1. The underlying command is `dagger call check --source=. --lint-manifest=<path>`. A source directory alone does not identify which files Git tracks, and Factory checks pass an executable and arguments without shell expansion. Developers and Factory use `node ci/check.mjs` from the repository root to generate the same path list without shell-specific argument handling or sending Git metadata to Dagger. The launcher reads the local Git index with `git ls-files -z -- '*.json' '*.md'`, passes the list as a manifest file, and forwards Dagger's exit status. Dagger handles all verification and excludes Git metadata, local Factory state, and environment caches from the checkout input.
2. Dagger runs the locked installs, static checks, and unit suite in containers with pinned tools. On success, it uses its built-in Dockerfile build and image archive support to build both apps for the same platform. The design does not use `dagger.io/docker@main`: Dagger can build the images itself, and the smoke tests use the standard Docker and Compose CLI to run them.
3. Dagger starts a disposable Docker daemon as a service for the smoke runner. Only that daemon gets the privileges it needs, and the runner reaches it over Dagger's private service network, not through a host socket or published port. The runner has the locked Python test environment, a pinned Docker client, and a pinned Compose plugin. It loads the image archives into the daemon with `docker load`, verifies the loaded image IDs against the archives' image configuration digests, and gives Compose unique tags for those IDs. Compose uses the locally loaded images without rebuilding or pulling them. No app image registry is needed.
4. The runner invokes `uv run --no-sync behave tests/smoke/features` from the repository root. A Behave `before_all` hook assigns a unique Compose project name and registers cleanup before startup. Each scenario starts its service on the Compose project network. A one-shot probe reuses the bridge image with its entry point overridden and retries a TCP connection to `bridge` on the documented port. The worker steps use the same daemon to check that the worker's foreground Python process stays running for a short observation window with restarts disabled. Bound probes and startup operations by documented deadlines and reject early exits. Neither service publishes a host port.
5. On failure, capture the affected service's status before stopping the stack. On both success and failure, the cleanup hook runs `docker compose stop` without removing resources. The stopped containers remain inspectable with `docker compose logs` until Dagger releases the daemon. Collect those logs before release and make them available after the check through its output or a documented artifact. Bound cleanup operations and report stop or log collection failures without replacing an earlier test failure. If the tests passed but cleanup failed, fail the check.

## Testing plan

These checks apply to the future implementation. This spec-only change does not add or run them.

| Check | Level | What to verify | Requirements |
| --- | --- | --- | --- |
| Locked install | Build check | Install from the lock in a clean checkout. Test a missing and a stale Python lock separately. Confirm neither app image contains verification tools or the other app. | [R1](#r1-uv-dependency-management) |
| Ruff | Static check | Verify clean sources pass. Separately introduce an unsorted import, a function exceeding a structural limit, and a format deviation. Each fails without changing source. | [R6](#r6-python-style-and-static-verification) |
| Mypy | Static check | Verify typed code passes. Separately remove a required annotation and introduce an incompatible return type; each fails. Exercise app code, a unit or property-based test, and a smoke-test step or hook. | [R6](#r6-python-style-and-static-verification) |
| Import Linter | Static check | Verify both packages pass when independent. Check direct cross-package imports in both directions and an indirect import via a module in the graph; each breaks the contract. | [R7](#r7-python-import-boundaries) |
| ESLint | Static check | Verify clean tracked JSON and Markdown pass, including dot-directory files and Markdown with YAML front matter. Separately introduce invalid JSON, a duplicate key, and an empty Markdown link. Each fails without rewriting files. | [R8](#r8-json-and-markdown-linting) |
| Unit and property examples | Unit | After the locked install, run `uv run --no-sync pytest tests/unit` without Docker or network services. Confirm pytest discovers and passes both example types for each app. Introduce a failing assertion in each example type and verify pytest fails. | [R9](#r9-unit-and-property-based-tests) |
| Bridge starts | End-to-end smoke | Connect from the Compose network without sending a webhook. With the port unavailable, confirm a bounded failure with bridge diagnostics. | [R2](#r2-bridge-startup), [R4](#r4-compose-smoke-tests) |
| Worker starts | End-to-end smoke | Observe the worker running without a Temporal service. Force the worker to exit before passing and confirm a bounded failure with worker diagnostics. | [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| Compose stop and logs | Smoke integration | For passing and failing scenarios, confirm the services are stopped but containers and their logs remain available until the daemon exits. Confirm the runner leaves readable logs after exit. Simulate a stop or log collection failure to verify it fails an otherwise passing check and does not mask an earlier scenario failure. | [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci) |
| Dagger and Factory | CI integration | Run `node ci/check.mjs` manually and through Factory. Verify tracked working-tree lint inputs, stage ordering, the unit suite, both smoke scenarios, and that service image IDs match the current build archives in a fresh daemon with app image pulls disabled. Verify that lock, static, unit, build, smoke, and cleanup failures propagate. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification), [R7](#r7-python-import-boundaries), [R8](#r8-json-and-markdown-linting), [R9](#r9-unit-and-property-based-tests) |
| Testing guidance | Documentation review | Follow the knowledge-base index link and check that the documented layout, test selection advice, and commands match the implementation. | [R10](#r10-testing-best-practices) |

## Dependencies, risks and open decisions

The host needs Git, the pinned Node and Dagger CLI versions, and a compatible Docker-backed Dagger engine. Compose runs inside Dagger, not on the host. Restrict this entry point to trusted local checkouts. This spec does not verify that the pinned engine can run the nested daemon or that the pinned Docker version can load the Dagger image archives on each supported platform. Validate both, check that logs remain accessible after the daemon exits, and document the supported setup, including any Docker Desktop constraints, before switching Factory's check. Fetching pinned tool images or dependencies may still need network access; Compose must not fetch app images.
