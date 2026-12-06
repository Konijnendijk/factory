# Issue #30: Add Behave and Compose startup checks for both skeletons

## Goal and scope

Apply [PR #50 review 6209717816](https://github.com/Konijnendijk/factory/pull/50#pullrequestreview-6209717816). Keep exactly one Behave startup scenario per app, supplied local images, no image builds or pulls by Compose, and the fixed `factory-smoke` project. Neither test sends application data or starts Temporal. Behave stops the stack on success and failure without removing it or reporting pre-stop diagnostics. Dagger integration and automated post-stop logs remain in [#32](https://github.com/Konijnendijk/factory/issues/32).

## Implemented review

- **Bridge (R2, R4, AC2–AC3):** Remove the Compose `probe` service and `compose run` call. Publish only bridge TCP port `8080`, bound to IPv4 loopback on a Docker-assigned host port for standalone runs. Have Behave discover the mapping for the Compose bridge and retry a direct TCP connection to it within the existing startup deadline. Close the socket without sending data. Keep the bridge process continuity check. Check the bridge's Linux IPv4 socket table for a listener on `0.0.0.0:8080`: Docker Desktop accepted a raw loopback TCP connection even when no service listened in the container. This passive check avoids a false positive without adding another container or sending application data. Do not publish a worker port.
- **Worker (R3, R4, AC2–AC3):** Pass as soon as the worker logs the exact `Worker startup complete` line within the deadline. Remove the executable/argument and ongoing process-identity checks, including any shared startup inspection that would reject a worker before its logs are read. A worker that never logs readiness must fail within the deadline. Leave the app's flushed marker and unit test intact. Use the reviewed scenario titles `The bridge accepts TCP connections` and `The worker completes startup`, and update the worker step text to describe what it checks.
- **Docker errors:** Keep `check=True` and raise `SmokeError` from `CalledProcessError` using the exception's message instead of constructing a separate output detail. Captured streams remain available on the original exception; they are not part of its default message. Preserve the timeout and missing-Docker handling.
- **Documentation:** Update [the skeleton spec](../../specs/python-app-skeletons.md) (requirements, acceptance criteria, design, and test plan) and [the README](../../README.md#develop) for the published bridge port and readiness-only worker check. Document the local daemon requirement for the standalone loopback probe. Record that #32 must give the future Dagger runner private access to the bridge without publishing it on the developer host. No knowledge-base entry changes are needed.

## Verification

- **Review:** Implementation commit `7d2c5e0` addresses all six inline comments in the selected review. It builds on task start `a4759d0`, which already added the worker marker and stop-only cleanup.
- **Implementation checks:** Mocked checks covered loopback port parsing and invalid mappings, IPv4 listener detection, deadline-bounded retries and socket close, and Docker error chaining. Docker Desktop fixtures confirmed that a worker emitting only near-matches fails at the deadline, while a worker logging the exact line and exiting with code 23 passes. Only the bridge published a loopback port, and Compose created no probe container.
- **Final Compose verification (AC2–AC3):** Both Behave scenarios passed on Docker Desktop against the existing local review images. A bridge with no listener and a worker that exited without logging readiness each returned nonzero at the 20-second deadline. Behave stopped and retained the test containers on success and failure. Manual `docker compose down` removed them between runs.
- **Final local checks:** The configured local CI passed all 170 Node bootstrap tests against `7d2c5e0`. All four Python unit tests, Ruff lint and format, mypy, and Import Linter passed on the same checkout. The configured Node suite does not replace the Docker smoke checks.

## Remaining work

No implementation work remains for this review. Dagger integration and automated post-stop log collection remain in #32.
