# Python app skeletons

## Problem and intended outcome

Factory relies on a provisional Node bootstrap workflow and does not yet have its intended Temporal and Pi setup. The first step is to establish runnable Python skeletons for the webhook-to-Temporal bridge and Temporal worker, with repeatable local checks that build, start, and verify both apps.

## Scope and non-goals

This spec covers the two skeletons, uv dependency management, local Dagger CI, unit and property-based test examples, startup tests with Behave and Docker Compose, Python style, typing and import boundaries, and linting for JSON, Markdown, and both app Dockerfiles. The full Temporal and Pi integration is out of scope.

The skeletons do not accept or forward webhooks, connect to Temporal, poll for work, or run workflows or activities. Do not add unused dependencies, a live Temporal service, or a bridge health endpoint for these checks. Hosted CI and continuous delivery are out of scope. Publish a separate coding style entry in the knowledge base as follow-up work; this spec defines the initial style rules.

## Requirements and constraints

### R1. uv dependency management

Use a uv workspace with a root `pyproject.toml` and one committed `uv.lock`. Declare the supported Python version and each app's runtime dependencies. Both the image builds and the verification runner must use the committed resolution and fail if the lock is missing or stale. Keep development and test tools in a separate dependency group that is not installed in the app images. Add runtime dependencies only when the skeletons use them.

### R2. Bridge startup

Provide a runnable Python entry point for the bridge that listens on `0.0.0.0:8080` over TCP. For standalone smoke tests, Compose publishes that port on a Docker-assigned IPv4 loopback port. Behave connects directly to the published port without sending application data.

### R3. Worker startup

Provide a runnable Python entry point for the Temporal worker skeleton. After installing its stop handlers and before waiting in the foreground, the worker logs `Worker startup complete`. That exact log line is sufficient for the smoke test. The worker must not require a Temporal server or publish a port.

### R4. Compose smoke tests

Use Behave to define and run one startup scenario per app and to manage the Compose test stack. Run the exact app images built by the current check. Fail each scenario if its startup condition is not met within 20 seconds. Behave identifies the failed scenario without collecting or reporting pre-stop diagnostics. Stop the stack on success and failure without removing its resources. The Dagger runner collects logs after the stack stops and makes them available after the check ends.

### R5. Local Dagger CI

Provide one documented Dagger CLI command for developers and Factory. Use Dagger to verify locks, run static checks and the Python unit suite, build both app images, and run both Behave scenarios in an isolated Docker environment. A failure in any required stage must make the command exit nonzero. In the future implementation, replace the Node bootstrap test command in [Factory's configured checks](../.factory/config.json) with this command. Do not add a host-side launcher or hosted CI, and do not require deployment credentials.

### R6. Python style and static verification

Follow PEP 8 naming conventions and use absolute imports across packages. Require parameter and return annotations on functions and methods in both apps and all Python test code, including Behave steps and hooks. Configure mypy with `disallow_untyped_defs` to reject missing or incomplete annotations and check type compatibility. Enable Ruff `ANN204` to require explicit return annotations on special methods, including `__init__`. Do not suppress missing-import diagnostics globally.

Use shared Ruff lint and format settings for the same Python sources. In addition to naming and import order, enable `C901` (complexity limit of 10), `PLR0912` (at most 12 branches), and `PLR0913` (at most 5 arguments, under Ruff's counting rules). Run both Ruff checks without fixing files. Document any narrowly scoped rule exceptions in the shared configuration.

### R7. Python import boundaries

Configure Import Linter with both app packages as roots. An `independence` contract must forbid either `factory_bridge` or `factory_worker` from importing the other, including indirect imports through modules in the checked graph. Do not create shared layers solely for the skeletons. A broken contract must fail CI.

### R8. JSON and Markdown linting

Use one ESLint invocation with the `@eslint/json` and `@eslint/markdown` language plugins to lint `.json` and `.md` files in the filtered working tree, including files in dot directories and untracked files that are not ignored. Exclude Git-ignored paths, local Factory state, and generated dependency and cache directories. Check JSON syntax and reject duplicate keys. Check GitHub Flavored Markdown, including YAML front matter handling, and reject empty links. Treat findings as errors and do not rewrite files.

### R9. Unit and property-based tests

Use pytest for unit tests and Hypothesis for property-based tests. For each app, provide at least one runnable example of a fixed-input unit test and one runnable example that checks a property over generated inputs. Use deterministic code that can run without Docker, network services, or a Temporal server; do not add application behavior just to give the examples something to test.

### R10. Testing best practices

Add an indexed knowledge-base entry that explains when to use unit, property-based, and smoke tests, where to put them, and how to run them and the full local check. Follow the [knowledge-base writing guide](../knowledge-base/writing-knowledge-entries.md).

### R11. Dockerfile linting

Run a pinned Hadolint release in the shared local Dagger check for `apps/bridge/Dockerfile` and `apps/worker/Dockerfile`. Report lint findings with the Dockerfile path and fail verification on warnings or errors without rewriting files. Linting does not replace building either image.

## Acceptance criteria

| Criterion | Observable outcome | Requirements |
| --- | --- | --- |
| AC1 | A fresh checkout can install from the committed Python lock. A missing or stale lock fails verification. App images contain only the selected app and its runtime dependencies, not verification tools. | [R1](#r1-uv-dependency-management) |
| AC2 | The standalone bridge scenario opens a direct TCP connection to the bridge's loopback-published port. The worker scenario passes when the worker logs the exact startup message, without checking that the worker is still running. Neither needs a webhook or Temporal service. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC3 | A bridge that does not listen or a worker that does not log readiness fails the relevant scenario within its startup deadline. Behave stops the stack without removing it or reporting pre-stop diagnostics. The Dagger runner makes the stopped stack's logs available after the check. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC4 | Factory and developers use the same local entry point. It checks locks, runs the static checks (including Dockerfile linting) and unit suite, builds both app images, and runs both smoke scenarios against those exact images without pushing or pulling the app images. Any required stage failure returns a nonzero status. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification), [R7](#r7-python-import-boundaries), [R8](#r8-json-and-markdown-linting), [R9](#r9-unit-and-property-based-tests), [R11](#r11-dockerfile-linting) |
| AC5 | Shared Ruff checks reject lint, structure, and format violations in the apps and Python test code. Mypy rejects missing annotations and incompatible types. The checks do not rewrite files. | [R6](#r6-python-style-and-static-verification) |
| AC6 | Import Linter accepts the independent packages and rejects an import path between them in either direction. | [R7](#r7-python-import-boundaries) |
| AC7 | The shared ESLint check reads current JSON and Markdown from the filtered working tree, including unstaged edits, non-ignored untracked files, and files in dot directories. Malformed JSON, duplicate JSON keys, and empty Markdown links fail verification without rewriting files. Violations in excluded paths do not fail verification. | [R8](#r8-json-and-markdown-linting) |
| AC8 | The unit suite discovers and runs a fixed-input example and a Hypothesis property for each app without Docker or external services. | [R9](#r9-unit-and-property-based-tests) |
| AC9 | The knowledge-base index links to testing best practices covering test selection, layout, and commands. | [R10](#r10-testing-best-practices) |
| AC10 | Both clean Dockerfiles pass Hadolint. A warning or error in either fails CI and identifies the affected file without rewriting it. A passing lint stage still requires both image builds. | [R5](#r5-local-dagger-ci), [R11](#r11-dockerfile-linting) |

## High Level Design

### Directory layout

| Path | Purpose |
| --- | --- |
| `pyproject.toml`, `uv.lock` | Root uv workspace and locked `dev` dependency group for containerized verification; Ruff, mypy, and Import Linter configuration. |
| `apps/bridge/` | App manifest, `src/factory_bridge/` with a runnable entry point, and a Dockerfile. |
| `apps/worker/` | App manifest, `src/factory_worker/` with a runnable entry point, and a Dockerfile. |
| `tests/unit/` | Pytest `test_*.py` files and Hypothesis examples for both apps. |
| `tests/smoke/docker-compose.yaml` | Bridge and worker test services, with a loopback-only port mapping for the bridge. |
| `tests/smoke/features/` | Behave feature file, Compose lifecycle in `environment.py`, and step definitions in `steps/`. |
| Dagger module configuration and source | Python `verify` function that defines the check stages, builds the images, and passes them to the smoke tests. Dagger runs the function when the CLI invokes it. |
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

Install ESLint and both plugins with `npm ci` at the repository root in the lint container. Run the installed ESLint binary once from that directory with JSON and Markdown globs and `--max-warnings=0`, without `--fix`. Pass the globs to ESLint without shell expansion, configure the language plugins to cover dot directories, and exclude installed dependencies from discovery.

In a separate lint container, run `hadolint --failure-threshold warning apps/bridge/Dockerfile apps/worker/Dockerfile` against those files from the same working-tree input used for the builds. Record the Hadolint release and pin its runner image by digest in the CI configuration. Keep linting separate from image builds and out of the app runtime images.

Commit the Python, uv, Node, and Docker/Compose version pins with the CI configuration. Pin the Dagger CLI and engine versions, and commit the module configuration and generated SDK bindings. Pin build and runner base images by digest. Do not install unpinned tools on demand during verification.

### Dagger and Compose execution

1. Developers run `dagger call verify` from the repository root, and Factory uses the same command as the fixed argument list `["dagger", "call", "verify"]`. The module uses the local working tree rather than a Git commit snapshot or a list from the Git index. Apply Git ignore rules and exclude Git metadata (including worktree `.git` files), `bootstrap/.factory-local/`, and generated dependency and cache directories before importing the source into the engine. Keep source files in dot directories, such as `.factory/config.json`, in scope.
2. Dagger runs the locked installs, static checks (including Hadolint), and unit suite in containers with pinned tools. On success, it uses its built-in Dockerfile build and image archive support to build both apps for the same platform. The design does not use `dagger.io/docker@main`: Dagger can build the images itself, and the smoke tests use the standard Docker and Compose CLI to run them.
3. Dagger starts a disposable Docker daemon as a service for the smoke runner. Only that daemon gets the privileges it needs, and the runner reaches it over Dagger's private service network, not through a host socket or published port. The runner has the locked Python test environment, a pinned Docker client, and a pinned Compose plugin. It loads the image archives into the daemon with `docker load`, verifies the loaded image IDs against the archives' image configuration digests, and gives Compose unique tags for those IDs. Compose uses the locally loaded images without rebuilding or pulling them. No app image registry is needed.
4. Invoke `uv run --no-sync behave tests/smoke/features` from the repository root. Standalone and Dagger runs use the same fixed `factory-smoke` Compose project name. The Behave `before_all` hook requires a clean stack and registers cleanup before startup. Each scenario starts its service on the Compose network. For standalone runs, use a local Docker daemon so Behave can discover and connect to the bridge's loopback-published port. Behave also checks the bridge's Linux IPv4 socket table because a Docker port forwarder can accept connections without a listener in the container. The worker scenario polls service logs for the startup line and does not inspect the worker process. The future Dagger runner ([#32](https://github.com/Konijnendijk/factory/issues/32)) must give Behave private access to the bridge without publishing the port on the developer's host.
5. On both success and failure, the Behave cleanup runs `docker compose stop` without removing resources. It does not collect or report diagnostics before stopping. Standalone callers can inspect the stopped stack and must bring it down before rerunning. Dagger collects the stopped stack's logs before releasing the daemon and makes them available after the check through its output or a documented artifact. Bound cleanup operations and report stop or log collection failures without replacing an earlier test failure. If the tests passed but cleanup failed, fail the check.

## Testing plan

The standalone smoke checks can run before the Dagger runner is available.

| Check | Level | What to verify | Requirements |
| --- | --- | --- | --- |
| Locked install | Build check | Install from the lock in a clean checkout. Test a missing and a stale Python lock separately. Confirm neither app image contains verification tools or the other app. | [R1](#r1-uv-dependency-management) |
| Ruff | Static check | Verify clean sources pass. Separately introduce an unsorted import, a function exceeding a structural limit, and a format deviation. Each fails without changing source. | [R6](#r6-python-style-and-static-verification) |
| Mypy | Static check | Verify typed code passes. Separately remove a required annotation and introduce an incompatible return type; each fails. Exercise app code, a unit or property-based test, and a smoke-test step or hook. | [R6](#r6-python-style-and-static-verification) |
| Import Linter | Static check | Verify both packages pass when independent. Check direct cross-package imports in both directions and an indirect import via a module in the graph; each breaks the contract. | [R7](#r7-python-import-boundaries) |
| ESLint | Static check | Verify clean JSON and Markdown pass, including dot-directory files and Markdown with YAML front matter. Separately introduce invalid JSON in a tracked dot-directory file, a duplicate key, and an empty Markdown link as unstaged edits. Each fails without rewriting files. A non-ignored untracked file with a violation fails without staging it; equivalent violations in Git-ignored files or excluded local state, dependency, and cache directories do not affect the result. | [R8](#r8-json-and-markdown-linting) |
| Hadolint | Static check | Verify both clean Dockerfiles pass. Introduce a lint warning in each Dockerfile in turn that does not prevent it from building. Each change fails the lint stage with the affected path and leaves the file unchanged. Verify lint success does not skip either image build. | [R5](#r5-local-dagger-ci), [R11](#r11-dockerfile-linting) |
| Unit and property examples | Unit | After the locked install, run `uv run --no-sync pytest tests/unit` without Docker or network services. Confirm pytest discovers and passes both example types for each app. Introduce a failing assertion in each example type and verify pytest fails. | [R9](#r9-unit-and-property-based-tests) |
| Bridge starts | End-to-end smoke | Connect directly to the bridge's loopback-published port without sending a webhook. Confirm a bounded scenario failure when no service listens in the container, even if Docker accepts TCP connections on the published port. | [R2](#r2-bridge-startup), [R4](#r4-compose-smoke-tests) |
| Worker starts | End-to-end smoke | Observe the worker's exact startup log line without a Temporal service. Confirm the scenario passes if the worker logs readiness and exits. Confirm a bounded failure if the worker exits without logging readiness. | [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| Compose stop and logs | Smoke integration | For passing and failing scenarios, confirm the services are stopped but containers and their logs remain available until the daemon exits. Confirm the runner leaves readable logs after exit. Simulate a stop or log collection failure to verify it fails an otherwise passing check and does not mask an earlier scenario failure. | [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci) |
| Dagger and Factory | CI integration | Run `dagger call verify` manually and through Factory. Verify both callers return the same result for a clean tree, a lint failure in an unstaged edit, and a lint failure in a non-ignored untracked file. Verify Git metadata and local state are absent from Dagger's input, the static checks (including both Dockerfiles) and unit suite run before image builds, and both smoke scenarios use image IDs from the current build archives in a fresh daemon with app image pulls disabled. Verify that lock, static, unit, build, smoke, and cleanup failures propagate. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification), [R7](#r7-python-import-boundaries), [R8](#r8-json-and-markdown-linting), [R9](#r9-unit-and-property-based-tests), [R11](#r11-dockerfile-linting) |
| Testing guidance | Documentation review | Follow the knowledge-base index link and check that the documented layout, test selection advice, and commands match the implementation. | [R10](#r10-testing-best-practices) |

## Dependencies, risks and open decisions

The full check needs the pinned Dagger CLI and a compatible Docker-backed Dagger engine. Python, uv, Node, ESLint, Hadolint, and Compose run inside Dagger; the check does not need a host Python environment. Restrict this entry point to trusted local checkouts. This spec does not verify that the pinned engine can run the nested daemon or that the pinned Docker version can load the Dagger image archives on each supported platform. Validate both, check that logs remain accessible after the daemon exits, and document the supported setup, including any Docker Desktop constraints, before switching Factory's check. Fetching pinned tool images or dependencies may still need network access; Compose must not fetch app images.
