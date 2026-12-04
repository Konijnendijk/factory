# Issue #23: Build a runnable Python bridge skeleton

## Scope

Implement the bridge portion of [R1, R2, AC1, and AC2](../../specs/python-app-skeletons.md#r2-bridge-startup). The bridge listens on TCP port `8080`, accepts connections without exchanging application data, and runs without webhooks, Temporal, a health endpoint, or Behave. Factory's configured check is unchanged.

## Implementation

- Preserved the original bridge manifest, typed standard-library listener, and workspace registration from `5e47e62`.
- Used pinned uv `0.13.12` with Python `3.15.2` to add the bridge to the shared lock. No existing dependency changed. The builder uses the matching uv build backend.
- Added a repository-root, digest-pinned, multi-stage Docker build. The build requires `uv.lock`, passes `--locked`, and installs only the bridge with development groups disabled. The final image runs as a non-root user and does not include uv or the build context.
- Documented the build and TCP-only Docker network probe under **Develop** and **Run** in the [README](../../README.md).

## Original verification

- Locked host sync, Ruff lint and format, and mypy passed. The installed console script accepted two local connections and closed them without sending data.
- The image built from a clean checkout with Docker Desktop's Linux/amd64 engine. A separate container made two TCP connections on an internal network; the bridge returned EOF with no data and stayed running without restarts. No host port was published.
- The image had only `factory-bridge` installed. It was non-root and contained no worker, development tools, uv executable, or build checkout.
- Disposable build contexts rejected a missing lock and a stale lock separately. The configured local CI passed all 170 tests, and `git diff --check` passed.

## PR #45 review follow-up

[Review 6194772310](https://github.com/Konijnendijk/factory/pull/45#pullrequestreview-6194772310) asks to align the bridge manifest with the worker's and match the worker's startup instructions. Keep the existing module entry points, shared lock enforcement, and TCP-only behavior.

1. [x] Address the [manifest feedback](https://github.com/Konijnendijk/factory/pull/45#discussion_r4804317889). Remove the bridge console script and `[tool.uv.build-backend]` overrides. The existing `src/factory_bridge` path matches uv's default layout for `factory-bridge`. Keep the common `[build-system]` in both apps: without it, uv treats a project as non-packaged by default, but both Docker builds rely on `uv sync` installing the selected app so `python -m` can find it. The bridge Docker command already uses `python -m factory_bridge`. Leave the worker manifest and shared lock unchanged if the locked sync confirms no lock change is needed.
2. [x] Address the [README feedback](https://github.com/Konijnendijk/factory/pull/45#discussion_r4804330281). Give the bridge the same “After building … start …” prose and standalone, detached, named `docker run` command as the worker, using `factory-bridge:local` and no published port. In a separate optional smoke section, create a named Docker network, connect the already-running bridge, and probe TCP port `8080` from a peer container. Document cleanup. Preserve the bootstrap link and worker instructions.
3. [x] Build and smoke-test both app images after the manifest change, follow the documented bridge startup and probe in order, and run docs lint and `git diff --check`. Record the verification in the README commit.
4. [x] Review both implementation commits and rerun configured local CI. No implementation steps remain.

### Follow-up tests and evidence

| Check | Level | Expected result |
| --- | --- | --- |
| Locked workspace sync and static checks | Build and static | With the pinned Python and uv, `uv sync --locked --all-packages` installs both modules without changing `uv.lock`. Ruff lint and format and mypy still pass. |
| App images and startup | Build and smoke | Build both images from the repository root with the locked configuration. Each image still contains only its own app and runtime dependencies. The bridge runs via its module entry point and closes a connection from a peer container on port `8080` without sending data. The worker stays running without Temporal. |
| README startup and probe | Documentation review and smoke | The bridge and worker startup blocks use parallel wording and the matching build tags. The standalone bridge start and separate probe steps work in the documented order without publishing a host port. Run docs lint. |
| Configured local CI | Bootstrap regression | On review baseline `6151d91`, manifest commit `b8e6aa8`, and README commit `63dcde0`: 170 passed, 0 failed, 0 skipped. This suite does not verify Python packaging, Docker startup, or docs lint. |

### Manifest step results

- `uv sync --locked --all-packages` passed in a fresh Linux container with uv `0.13.12` and Python `3.15.2`. Both app packages built, installed, and imported from outside the workspace. The bridge no longer registers a console script. The SHA-256 of `uv.lock` matched before and after the sync, and the checkout's lock is unchanged.
- The installed `python -m factory_bridge` accepted two loopback connections on port `8080`, closed both without sending data, and stayed running.
- Ruff lint and format checks and mypy passed on all four app source files. The first lint run flagged executable bits supplied by the Windows bind mount. The rerun restored the tracked file modes in the container copy only.
- The planner reviewed the clean `b8e6aa8` checkout and reran configured local CI: 170 passed, 0 failed, 0 skipped. The diff since `6151d91` was limited to the bridge manifest and this plan and passed `git diff --check`. README alignment, app image smoke checks, and docs lint were deferred to the README step.

### README step results

- Both images built from the repository root on Docker Desktop (Linux/amd64). Each locked install produced an image with only its own Python package.
- Both documented detached startup commands worked. The bridge joined the separate internal network and the documented peer probe connected to port `8080`. Two additional peer connections received EOF without data. The bridge stayed running without restarts or published ports, and the documented cleanup removed the bridge container and smoke network.
- The worker stayed running with networking and restarts disabled, needed no Temporal service, and exited with code `0` when stopped.
- `npm run lint:docs` and `git diff --check` passed.

### Final review

- The diff from `6151d91` through `63dcde0` changes only the bridge manifest, README, and this plan. Both packages retain the same `[build-system]` for the Docker installs. The shared lock, Dockerfiles, and runtime entry points are unchanged by the review follow-up.
- The planner independently reran the configured local CI on `63dcde0`: 170 passed, 0 failed, 0 skipped. Docs lint and `git diff --check` also passed.

### Knowledge-base updates

None. The README documents app startup. Shared testing guidance remains separate work.
