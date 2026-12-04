# Issue #26: Enforce independence between the bridge and worker packages

## Goal and scope

Add an Import Linter contract to the root `pyproject.toml` for `factory_bridge` and `factory_worker`. The contract must reject direct imports in either direction and indirect imports through a module in the checked graph. This implements the import boundary in [R7](../../specs/python-app-skeletons.md#r7-python-import-boundaries) and [AC6](../../specs/python-app-skeletons.md#acceptance-criteria). Dagger and changes to Factory's configured checks are out of scope ([#31](https://github.com/Konijnendijk/factory/issues/31)). Do not add a shared layer or change runtime code or dependency pins.

## Progress and evidence

- The starting commit, `dbc506e`, includes the locked uv workspace from #22 and both app skeletons from #23 and #24. The lock pins Import Linter 2.17 in the `dev` group. Both apps import only the standard library.
- `8efd3e0` adds the two package roots and the named `independence` contract to the shared configuration. `9753075` records the implementation checks. The final review confirmed that only `pyproject.toml` and this plan differ from the starting commit and that `git diff --check` passes.

### Implementation verification results

Used a disposable container built from the Python 3.15.2 and uv 0.13.12 images pinned in the app Dockerfiles because host `uv` is unavailable. `uv sync --locked --all-packages` succeeded against the workspace lock. `uv run --no-sync lint-imports` kept `Bridge and worker are independent` on the real packages (4 files, 0 dependencies).

Each negative case was run from the restored baseline and returned exit 1 with the named contract reported `BROKEN`: a direct `factory_bridge -> factory_worker` import; a direct `factory_worker -> factory_bridge` import; and a bridge import through a temporary in-package helper that imported `factory_worker` (5 files, 2 dependencies). After removing each fixture, the restored baseline passed again (4 files, 0 dependencies; contract `KEPT`).

The final diff has no test fixtures, lock changes, or app source changes. The final review reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/4145a06febab4b67-A8zOtS/task.json` from the control workspace: 170 passed, 0 failed, and 0 skipped. The configured bootstrap suite does not run Import Linter; the static checks above verify the contract separately.

## Remaining work

None for #26. Dagger integration remains in [#31](https://github.com/Konijnendijk/factory/issues/31).

## Verification cases

Run `uv sync --locked --all-packages` from the workspace root, then `uv run --no-sync lint-imports` for each static case. Use disposable copies of the real sources for negative cases. Start each case from the independent baseline so a previous violation cannot account for the failure.

| Case | Level | Expected result |
| --- | --- | --- |
| Independent packages | Static | Exit 0 and report the named contract as kept for both real roots. |
| Direct bridge-to-worker import | Static | Add an import from a bridge module to `factory_worker`. Exit nonzero and report the named contract as broken for that import. |
| Direct worker-to-bridge import | Static | Add an import from a worker module to `factory_bridge`. Exit nonzero and report the named contract as broken for that import. |
| Indirect import | Static | Make a bridge module import a temporary helper inside `factory_bridge`, and make only the helper import `factory_worker`. Exit nonzero and report a contract violation from that fixture. Do not rely on a config or missing-package error. |
| Restored baseline | Static | Remove the temporary imports and helper. Exit 0 again; confirm the lock and app sources match the starting commit. |
| Configured local CI | Bootstrap regression | Run the exact task command from the control workspace. All configured checks pass after implementation. |

## Knowledge-base updates

None. The shared configuration documents the roots and the independence rule.
