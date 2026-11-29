# Python app skeletons

## Problem and intended outcome

Factory currently verifies its Node bootstrap. Before adding webhook handling or Temporal workflows, it needs two runnable Python entry points and a repeatable local check that builds both apps, verifies that they start, and checks the Python source.

## Scope and non-goals

This spec covers the webhook-to-Temporal bridge and Temporal worker skeletons, uv dependency management, local Dagger CI, startup tests with Behave and Docker Compose, and Python coding style and static checks.

The skeletons do not accept or forward webhooks, connect to Temporal, poll for work, or run workflows or activities. Do not add unused dependencies, a live Temporal service, or a bridge health endpoint for these checks. Hosted CI and continuous delivery are out of scope. Publish a separate coding style entry in the knowledge base as follow-up work; this spec defines the initial style rules.

## Requirements and constraints

### R1. uv dependency management

Manage Python dependencies with uv. Declare the supported Python version and dependencies in `pyproject.toml` and commit the corresponding `uv.lock` file or files. Local verification and CI must use the committed resolution; CI must fail if the lock is missing or out of date rather than regenerate it. Keep development and test tools out of the application runtime dependencies. Add runtime dependencies only when the skeletons use them.

### R2. Bridge startup

Provide a runnable Python entry point for the bridge that listens on a documented TCP port. A TCP connection to the bridge in the Compose test environment is sufficient; no application request or response is required.

### R3. Worker startup

Provide a runnable Python entry point for the Temporal worker skeleton. The worker process must start and stay running long enough for the smoke check to observe it. A running process is sufficient; it must not require a Temporal server.

### R4. Compose smoke tests

Use Docker Compose to start the two built app images and Behave to run one startup scenario per app. Bound the wait for each startup check and fail if the service exits before passing or does not meet its startup condition in time. Report which service failed and tear down the test stack after both successful and failed runs.

### R5. Local Dagger CI

Provide a documented local Dagger check that builds both app images, runs the Python static checks, and runs both Behave scenarios against the built images. A failure in any required check must make the entry point exit nonzero. In the future implementation, replace the Node bootstrap test command in [Factory's configured checks](../.factory/config.json) with this local Dagger check. Do not add hosted CI or require deployment credentials.

### R6. Python style and static verification

Follow PEP 8 naming conventions, use absolute imports across packages, and annotate parameters and return values at public interfaces. Use a shared Ruff configuration for linting (including import order) and formatting across both apps and the Python test code. Dagger must run Ruff in check mode so lint and format violations fail CI without rewriting source files.

## Acceptance criteria

| Criterion | Observable outcome | Requirements |
| --- | --- | --- |
| AC1 | A fresh checkout can install the declared Python dependencies from the committed lock. A missing or stale lock fails verification. Runtime dependencies are used by the skeletons, not included for future features or verification. | [R1](#r1-uv-dependency-management) |
| AC2 | The bridge Behave scenario passes when it can connect to the bridge's TCP port. The worker scenario passes when it observes the worker process running. Neither scenario needs a real webhook or Temporal service. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC3 | An unavailable bridge port or a worker that exits before startup verification fails the relevant scenario within the startup timeout. The test stack is removed on success and failure. | [R2](#r2-bridge-startup), [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| AC4 | Factory's configured local check invokes Dagger instead of the bootstrap test command. The check builds both app images, verifies the lock, runs the static checks and both smoke scenarios, and returns a failing status when any required check fails. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification) |
| AC5 | Both skeletons and Python test code pass the shared Ruff lint and format checks. Review confirms the naming, import, and annotation conventions. | [R6](#r6-python-style-and-static-verification) |

## High Level Design

Factory invokes the same local Dagger check that developers can run directly. Dagger uses the locked Python dependencies to build the bridge and worker images and to run static verification. For the smoke run, Compose starts the images in an isolated test stack. Behave connects to the bridge port and checks that the worker's container is still running its Python entry point. The check reports the static and startup results and removes the Compose test stack.

## Testing plan

These checks apply to the future implementation. This spec-only change does not add or run them.

| Check | Level | What to verify | Requirements |
| --- | --- | --- | --- |
| Locked install | Build check | Install from the lock in a clean checkout. Check that a missing or stale lock fails and that verification tools are not application runtime dependencies. | [R1](#r1-uv-dependency-management) |
| Ruff and source review | Static check and review | Verify clean sources pass both checks. Introduce a lint violation and a formatting deviation separately and confirm each fails without rewriting the source. Review the style rules not enforced by Ruff. | [R6](#r6-python-style-and-static-verification) |
| Bridge starts | End-to-end smoke | Run the bridge in Compose and connect to its TCP port without sending a webhook. With the port unavailable, confirm the scenario fails within the timeout. | [R2](#r2-bridge-startup), [R4](#r4-compose-smoke-tests) |
| Worker starts | End-to-end smoke | Observe the worker process running in Compose without a Temporal service. With a worker that exits on startup, confirm the scenario fails. | [R3](#r3-worker-startup), [R4](#r4-compose-smoke-tests) |
| Factory check integration | CI integration | Run the documented local check through Factory. Confirm both images are built, the lock and static checks run, and both smoke scenarios execute. Verify that build, static, and smoke failures propagate to Factory and that the test stack is removed on both success and smoke failure. | [R1](#r1-uv-dependency-management), [R4](#r4-compose-smoke-tests), [R5](#r5-local-dagger-ci), [R6](#r6-python-style-and-static-verification) |

## Dependencies, risks and open decisions

Local verification requires Dagger and a working Docker engine with Docker Compose support. The implementation must document supported tool versions and make the built images available to the Compose smoke run. In particular, verify on the supported local setup that Compose can start those images without depending on a registry for them.
