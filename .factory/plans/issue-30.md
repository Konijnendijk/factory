# Issue #30: Add Behave and Compose startup checks for both skeletons

## Goal and scope

Verify the locally built bridge and worker images through exactly one Behave startup scenario per app. Cover [R2–R4 and the standalone part of AC2 and AC3](../../specs/python-app-skeletons.md#r2-bridge-startup). Use Compose's default file discovery in `tests/smoke` and the selected Docker daemon. Do not rebuild or pull app images in Compose, publish host ports, send webhook requests, add a health endpoint, or start Temporal.

The owner clarified that [standalone and Dagger runs use the same fixed project name and Dagger owns automatic log collection](https://github.com/Konijnendijk/factory/issues/30#issuecomment-7421310379). [Only the happy-path startup scenarios](https://github.com/Konijnendijk/factory/issues/30#issuecomment-7435651936) are required; bounded failure handling still applies. [Document manual teardown under README Develop](https://github.com/Konijnendijk/factory/issues/30#issuecomment-7435758370). Dagger integration, daemon provisioning, image archive handoff, and automatic log collection remain in [#32](https://github.com/Konijnendijk/factory/issues/32).

## Remaining steps

1. [x] Implement and verify the standalone smoke suite under `tests/smoke`.
   - Add `docker-compose.yaml` with bridge and worker services using required local tag inputs `BRIDGE_IMAGE` and `WORKER_IMAGE`, no builds, `pull_policy: never`, no published ports, and restarts disabled. Use a single fixed project name, `factory-smoke`, for the suite and later runner. Add an on-demand probe on the project network using the bridge image with its entry point overridden.
   - Add one feature with two scenarios, typed steps, and lifecycle hooks. Start only the service under test. Have the probe retry TCP connections to `bridge:8080` with per-attempt and overall bounds and no application data. Check for early bridge exit before accepting readiness. Observe the same worker container's foreground `python -m factory_worker` process on the selected daemon throughout a short window; reject exit or restart.
   - Use a monotonic startup deadline per service that covers Compose startup and readiness or observation. Use 20 seconds per service and a 3-second worker observation window, with bounded CLI calls, status capture, and stop. Establish cleanup before startup. On failure, identify the affected service and capture its status before stopping. On either outcome, use bounded `docker compose stop` only; keep containers and logs available. Surface stop failure without masking a prior scenario failure. Follow the shared Python lint and typing rules.
   - Verify both passing scenarios with the actual locally built images on a test Docker daemon, without webhook delivery or Temporal. Record the results in this plan and commit it with the suite.
2. [x] Add a brief README **Develop** walkthrough. Document the two tag inputs, fixed project name, bridge port, actual timing bounds, repository-root Behave command, and how to inspect `docker compose ps -a` and `docker compose logs` from `tests/smoke` with the same project and inputs after either outcome. Document that manual callers must run `docker compose down` after inspection and before rerunning, and must not overlap runs on one daemon. Check the walkthrough and docs lint.
3. [x] Review the committed diff since task start, confirm the standalone evidence, and rerun the exact configured local CI before returning ready.

## Verification

| Check | Level | Expected result |
| --- | --- | --- |
| Compose and Behave configuration | Configuration review | Default discovery from `tests/smoke`; exactly two registered scenarios, local-only images, fixed project, on-demand probe, no host ports or restart policy that could hide exits. |
| Bridge and worker startup | End-to-end smoke | Build both images from the checkout. Run `uv run --no-sync behave tests/smoke/features` from the repository root on a test Docker daemon. The bridge accepts TCP from its Compose peer, and the worker foreground process stays up through the observation window. Both scenarios pass without webhook delivery or Temporal. |
| Diagnostics and cleanup | Smoke inspection and code review | After the passing run, confirm the service containers are stopped and still inspectable and the project logs are accessible. Review that operation deadlines, service-specific pre-stop diagnostics, and stop-only cleanup also cover failures. Do not add failure scenarios or Dagger log collection tests to this issue. |
| Shared checks | Static and documentation | Run Ruff lint and format checks and mypy on `apps tests`, docs lint after the README edit, and `git diff --check`. |
| Configured local CI | Bootstrap regression | Run `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/0d3f875fcf51995f-Hro08I/task.json` from the control workspace. This suite does not exercise Compose or Behave. |

## Baseline evidence

- `factory/issue-30` was clean at task start `6cbacfe`. There are no implementation commits or changes since that start. No smoke suite or previous plan exists in the checkout.
- The uv workspace already locks Behave and configures Ruff and mypy for typed Python test code. Both app Dockerfiles are present. The bridge listens on TCP `8080`; the worker runs `python -m factory_worker` and waits without connecting to Temporal.
- Docker Compose `v5.0.1` and a Linux/amd64 Docker engine `29.1.3` responded locally. `uv` was not on the planner's shell PATH. Use the repository's pinned tools, in a checkout-local environment or a container, for verification. No issue-specific smoke checks have run yet.
- The exact configured local CI ran at the baseline: 170 passed, 0 failed, 0 skipped.

## Results

- Built both actual app images on Docker Desktop 29.1.3 (Linux amd64) and ran the repository-root Behave command with Compose 5.0.1 and the locked Python tools. Both scenarios passed without a live Temporal service, webhook requests, or published ports.
- Both completed service containers matched the supplied image IDs, had restarts disabled, and were stopped but still inspectable. The one-off probe was removed. Manual Compose log inspection and `down` succeeded. Rerunning before `down` reported an unclean project and left both original containers intact.
- A manual check with the bridge image supplied as the worker failed the existing worker scenario. The pre-stop status was shown, and the container was then stopped and retained. No failure scenarios or automatic log collection were added.
- All four Python unit tests, Ruff lint and format, mypy, ESLint, `git diff --check`, and all 170 configured bootstrap tests passed.

## Knowledge-base updates

None. Document standalone use in the README. Shared testing guidance is separate work.
