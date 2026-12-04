# Issue #23: Build a runnable Python bridge skeleton

## Scope

Implement the bridge portion of [R1, R2, AC1, and AC2](../../specs/python-app-skeletons.md#r2-bridge-startup). The bridge listens on TCP port `8080`, accepts connections without exchanging application data, and runs without webhooks, Temporal, a health endpoint, or Behave. Factory's configured check is unchanged.

## Implementation

- Preserved the original bridge manifest, typed standard-library listener, and workspace registration from `5e47e62`.
- Used pinned uv `0.13.12` with Python `3.15.2` to add the bridge to the shared lock. No existing dependency changed. The builder uses the matching uv build backend.
- Added a repository-root, digest-pinned, multi-stage Docker build. The build requires `uv.lock`, passes `--locked`, and installs only the bridge with development groups disabled. The final image runs as a non-root user and does not include uv or the build context.
- Documented the build and TCP-only Docker network probe under **Develop** and **Run** in the [README](../../README.md).

## Verification

- Locked host sync, Ruff lint and format, and mypy passed. The installed console script accepted two local connections and closed them without sending data.
- The image built from a clean checkout with Docker Desktop's Linux/amd64 engine. A separate container made two TCP connections on an internal network; the bridge returned EOF with no data and stayed running without restarts. No host port was published.
- The image had only `factory-bridge` installed. It was non-root and contained no worker, development tools, uv executable, or build checkout.
- Disposable build contexts rejected a missing lock and a stale lock separately. The configured local CI passed all 170 tests, and `git diff --check` passed.
