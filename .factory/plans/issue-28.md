# Issue #28: Add pytest and Hypothesis examples for both apps

## Goal and scope

Add a fixed-input pytest example and a Hypothesis property for each app under `tests/unit/`, using normal discovery. Cover [R9 and AC8](../../specs/python-app-skeletons.md#r9-unit-and-property-based-tests) without starting Docker, a listener, Temporal, or the smoke test stack. Use existing behavior where it makes a useful example. The [issue clarification](https://github.com/Konijnendijk/factory/issues/28#issuecomment-7390115790) allows placeholders when there is no suitable behavior. [Mark any placeholder for removal](https://github.com/Konijnendijk/factory/issues/28#issuecomment-7360217647) when a real example replaces it.

Keep the app code, dependency lock, and Factory configuration unchanged. Compose, Dagger, smoke tests, and the indexed testing guide are out of scope.

## Remaining steps

1. [x] Add `tests/unit/test_bridge.py` and `tests/unit/test_worker.py` with descriptive names for the fixed-input and generated examples. For the bridge fixed-input test, substitute a test double for `TCPServer`. Assert that the existing `main()` passes the expected address and handler to the server and calls `serve_forever` without opening a socket. The listener has fixed configuration and the connection handler intentionally does nothing; use a clearly named integer property placeholder, with a removal comment, rather than inventing input-driven behavior. For the worker fixed-input test, substitute signal registration and the blocking wait and verify that `main()` registers its stop handler for `SIGINT` and `SIGTERM` and waits. For the worker property, generate from the two supported signals and verify that the stop handler raises `SystemExit` with code `0`. Call the handler directly rather than sending signals. Run the locked install, the unit suite, and the shared Python checks, then record results.
2. [ ] Verify failure propagation. Introduce a failing assertion into a fixed-input example and run `uv run --no-sync pytest tests/unit`. Restore the assertion, introduce a failing property, and run the same command again. Record each expected nonzero exit and the corresponding failed test. Restore the property, rerun the passing suite, and review the diff to confirm neither temporary change remains.

## Verification

| Check | Level | Expected result |
| --- | --- | --- |
| `uv sync --locked --all-packages` | Build | The pinned uv and Python install the workspace and the existing development tools without updating `uv.lock`. |
| `uv run --no-sync pytest tests/unit` | Unit and property-based | Normal discovery runs at least one fixed-input example and one Hypothesis property in each app's test module. The suite passes with no services running. The two separate failure checks return nonzero, and the restored suite passes. |
| `uv run --no-sync ruff check apps tests`, `uv run --no-sync ruff format --check apps tests`, and `uv run --no-sync mypy apps tests` | Static | App and test sources pass shared lint, format, and typing checks. Test functions, including generated parameters, have explicit annotations. |
| Configured local CI | Bootstrap regression | `node --test bootstrap/factory.test.mjs` passes when invoked through the configured runner. This check does not exercise the Python examples. |

Step 1 results: `uv sync --locked --all-packages` passed with uv 0.13.12 and Python 3.15.2; `uv run --no-sync pytest tests/unit` passed (4 tests); Ruff lint, Ruff format check, and mypy passed. The two intentional failure-propagation checks are deferred to step 2 as requested. After the implementation commit, configured local CI (`node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/f0466f50fe49bbb9-A12BSx/task.json`) passed: 170 passed, 0 failed, 0 skipped.

## Baseline evidence

- The checkout started clean at `dbc506e`, with no implementation commits since the task start and no `tests/unit/` suite. The locked workspace (#22) and both app skeletons (#23 and #24) are present. `uv.lock` already includes pytest, Hypothesis, Ruff, and mypy.
- The planner ran the configured local CI on the baseline: 170 passed, 0 failed, 0 skipped. The baseline passed `git diff --check`. Python verification is pending: the examples do not exist yet, and `uv` was not on the planner's `PATH`.

## Knowledge-base updates

None. The indexed testing guide is separate work (#34). Keep the example modules and test names easy for that guide to reference.
