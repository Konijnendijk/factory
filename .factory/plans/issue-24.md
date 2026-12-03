# Issue #24: Build a runnable Python Temporal worker skeleton

## Goal and scope

Build a worker image that runs a foreground Python process without Temporal or credentials. This issue covers the worker portion of [R1, R3, AC1, and AC2](../../specs/python-app-skeletons.md#r3-worker-startup). Do not add a Temporal SDK or service, polling, workflows, activities, or unused runtime dependencies. The bridge, Behave scenario, shared static checks, and Dagger CI are separate work.

## Implementation

- Registered `apps/worker` in the workspace and regenerated the shared lock with uv 0.13.12. The worker has no runtime dependencies. Its typed Python module waits in the foreground without network or Temporal access and exits cleanly on termination.
- Added a repository-root Docker build with digest-pinned Python 3.15.2 and uv 0.13.12. The builder validates the full workspace lock, installs only the selected app without default dependency groups, and copies only that environment into the non-root runtime. The Dockerfile-specific context excludes local caches and other app source while retaining workspace manifests for lock validation.
- Documented building, observing, and stopping the worker under **Run** in the root README.

## Tests and evidence

| Check | Level | Result |
| --- | --- | --- |
| Local worker startup | Process smoke | Locked workspace sync passed. The installed worker was still running after two seconds without Temporal. |
| Image build | Build integration | Built from the repository root with Docker Desktop's Linux/amd64 engine (29.1.3). The builder installed only `factory-worker`. |
| Missing and stale locks | Build integration | Separate disposable contexts failed: the missing lock was rejected while copying build inputs, and uv rejected the stale lock during `--locked` sync after the app gained a dependency. No lock was created or rewritten. |
| Image startup and shutdown | Container smoke | With networking and restarts disabled, the same foreground Python process remained alive across three seconds with zero restarts. `docker stop` gave exit code 0. |
| Image isolation | Build integration | The runtime Python environment contained only `factory-worker` and ran as user 65532. A disposable build with a second workspace member and its own dependency also contained only `factory-worker`. |
| Static and bootstrap checks | Regression | Ruff lint and format checks and mypy with `--disallow-untyped-defs` passed for the worker. The configured Node suite passed all 170 tests. |

## Knowledge-base updates

None. Document this worker's run procedure in the README. The spec's shared testing best-practices entry is separate work.
