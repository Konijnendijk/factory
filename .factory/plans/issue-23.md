# Issue #23: Build a runnable Python bridge skeleton

## Goal and scope

Build a bridge image from the repository root using the committed uv workspace lock. The Python entry point listens on `0.0.0.0:8080` inside the container and accepts and closes TCP connections without reading or writing application data. This covers the bridge portion of [R1](../../specs/python-app-skeletons.md#r1-uv-dependency-management), [R2](../../specs/python-app-skeletons.md#r2-bridge-startup), and [AC1 and AC2](../../specs/python-app-skeletons.md#acceptance-criteria). Do not implement webhooks, forwarding, a health endpoint, Temporal integration, the worker, or the Behave scenario. Leave Factory's configured check unchanged.

## Progress

- Reviewed the task, repository policy, this plan, the Python app skeleton spec, and the initial checkout state. The checkout has only this plan staged; there are no implementation changes.
- Added the bridge project manifest and typed standard-library listener, and registered `apps/bridge` in the workspace.
- A bounded source-level smoke test passed: the listener accepted two local TCP connections without application data and stayed running. This does not replace the required locked-install check.
- The pinned uv 0.13.12 executable is unavailable, so the shared lock cannot safely be regenerated and the locked install, Ruff, and mypy checks remain pending. The Docker Desktop Linux engine is also unavailable, so Docker-dependent verification cannot run in this environment.
- After commit `5e47e62`, the configured local CI command passed: 170 tests passed, 0 failed, 0 skipped. The source-level TCP probe and TOML/Python syntax checks passed; Ruff and mypy were unavailable as local modules.

## Remaining steps

1. Finish the bridge workspace step: use pinned uv 0.13.12 to refresh the root `uv.lock` without upgrading existing dependencies, verify a locked install, run Ruff and mypy, and test two bounded connections to the installed entry point without sending application data. The manifest, typed standard-library listener, and workspace registration are committed; the lock and checks remain pending.
2. Add `apps/bridge/Dockerfile` and document how to build, start, and probe the bridge in the README's `Run` section. Use digest-pinned images and the repository's Python and uv pins. Require the workspace lock during the build and select only the bridge, excluding the `dev` group. Keep build tooling and source for other workspace members out of the final image.
3. Run the clean build, network probe, runtime inspection, and two negative builds below. Record the results and rerun configured local CI. Use disposable build contexts inside the task checkout for negative cases; do not modify the committed lock for those cases.

## Tests

| Check | Level | Expected result |
| --- | --- | --- |
| Installed entry point | Local integration | A locked sync installs the bridge without rewriting `uv.lock`. Start the installed entry point and make a bounded local TCP connection without sending data. The entry point remains running and accepts a second connection. |
| Python style | Static | Run Ruff lint and format checks and mypy against `apps/bridge` using the locked development tools. |
| Clean image and network probe | Build integration and smoke | Build with `apps/bridge/Dockerfile` from a clean repository-root context. Run the image on an isolated Docker network. A separate probe container connects to the bridge by name on port `8080` without publishing a host port or sending application data. |
| Missing lock | Build negative case | Omit `uv.lock` in a disposable context. The build fails and does not resolve a new lock. |
| Stale lock | Build negative case | Change dependency metadata in a disposable context without updating `uv.lock`. The build fails explicitly because the lock needs updating. |
| Runtime contents | Image inspection | Inspect installed distributions and files. The bridge is installed; the worker, uv build tooling, and all six verification tools from the root `dev` group are absent. |
| Configured local CI | Bootstrap regression | The configured Node suite passes after implementation. This suite does not exercise the bridge image. |

## Baseline evidence

- `factory/issue-23` starts clean at `bf6d558`, equal to `task.start`. There are no implementation commits or app files. The #22 root workspace and shared lock are present, with no workspace members. The root pins are Python `3.15.2` and uv `0.13.12`; the shared Ruff and mypy settings are already in place.
- Ran the configured launcher from the control workspace: 170 passed, 0 failed, 0 skipped. The baseline `git diff --check` passed.
- `uv` is not on the planner's PATH. The Docker CLI is present, but `docker version` could not reach Docker Desktop's Linux engine. This does not block the first implementation step; build and network verification require a reachable Linux engine and remain pending.

## Knowledge-base updates

None. Add the bridge port and TCP-only run instructions to the root README. The spec's testing best-practices entry is separate work.
