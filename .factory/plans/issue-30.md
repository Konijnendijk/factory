# Issue #30: Add Behave and Compose startup checks for both skeletons

## Scope

Run exactly one Behave startup scenario per app, using supplied local images and the fixed `factory-smoke` Compose project. Do not build or pull images in Compose, publish ports, send webhook requests, or start Temporal. The suite stops the stack without removing it; the README explains manual inspection and teardown. Dagger integration and automated log collection remain in [#32](https://github.com/Konijnendijk/factory/issues/32).

## PR #50 review

- Use `check=True` for Docker CLI calls and chain `CalledProcessError` into `SmokeError` without losing command output or the exit code.
- Keep the TCP probe on the Compose network with no published port, per the owner's clarification. Use Compose's default network without a separate `internal` setting. The on-demand probe reuses the bridge image and sends no application data.
- Replace the worker's fixed observation window with a flushed readiness message. Emit it after installing both stop handlers and creating the foreground wait event. The smoke check waits for that line and verifies the same worker process is still running without restarts.
- Remove the pre-stop diagnostics hook entirely. Preserve bounded startup and the stop-only cleanup on both outcomes. The spec now states these decisions explicitly; post-stop log collection still belongs to the runner.

## Verification

- Both smoke scenarios passed on Docker Desktop Linux amd64 with the locally built images. The worker's startup line was present. Both containers remained stopped and inspectable, with no published ports or restarts.
- In disposable images, an early worker exit and a bridge that never listened each failed its existing scenario within the startup deadline. Cleanup stopped and retained the containers without a pre-stop status report. Manual teardown removed the test project. No additional Behave scenario was added.
- The worker unit test verifies that handlers are installed and readiness is emitted before waiting. All four Python unit tests, Ruff lint and format, mypy, Import Linter, ESLint, all 170 configured bootstrap tests, and `git diff --check` passed.
