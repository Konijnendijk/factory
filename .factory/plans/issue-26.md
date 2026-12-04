# Issue #26: Enforce independence between the bridge and worker packages

## Goal and scope

Add an Import Linter contract to the root `pyproject.toml` for `factory_bridge` and `factory_worker`. The contract must reject direct imports in either direction and indirect imports through a module in the checked graph. This implements the import boundary in [R7](../../specs/python-app-skeletons.md#r7-python-import-boundaries) and [AC6](../../specs/python-app-skeletons.md#acceptance-criteria). Dagger and changes to Factory's configured checks are out of scope ([#31](https://github.com/Konijnendijk/factory/issues/31)). Do not add a shared layer or change runtime code or dependency pins.

## Progress and evidence

- The checkout started clean at `dbc506e` (`task.start`). No implementation commits follow it. The locked workspace from #22 and both real skeletons from #23 and #24 are present. Both apps currently import only the standard library.
- The root manifest already lists Import Linter in the `dev` group, and `uv.lock` pins Import Linter 2.17. The manifest does not yet configure any Import Linter roots or contracts.
- The exact configured local CI passed on the starting commit: 170 passed, 0 failed, 0 skipped. The bootstrap test suite does not run Import Linter. No contract results exist yet.
- `uv` is not on the host shell's PATH. The Linux Docker engine is available; if needed, use a disposable verification container with the Python 3.15.2 and uv 0.13.12 images pinned in the app Dockerfiles. The app runtime images do not contain the verification tools or both packages.

## Remaining work

- [x] Configure `[tool.importlinter]` with `root_packages = ["factory_bridge", "factory_worker"]` and add a named `[[tool.importlinter.contracts]]` entry of type `independence` that lists both packages. Verify against the locked workspace and record the results below. Commit the configuration and plan, not the temporary fixtures or caches.
- [x] Reviewed the implementation diff after testing; `uv.lock` and both app source trees are unchanged and no test artifacts remain. After the implementation commit, ran the exact configured local CI command from the control workspace: `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/4145a06febab4b67-A8zOtS/task.json` — passed (170 tests, 0 failures, 0 skipped).
- [x] Reviewed the starting checkout diff and this plan before editing. The branch is `factory/issue-26` at `dbc506e`; the checkout has no tracked changes, and this plan is the only pre-existing untracked file.

### Implementation verification results

Used a disposable container built from the Python 3.15.2 and uv 0.13.12 images pinned in the app Dockerfiles because host `uv` is unavailable. `uv sync --locked --all-packages` succeeded against the workspace lock. `uv run --no-sync lint-imports` kept `Bridge and worker are independent` on the real packages (4 files, 0 dependencies).

Each negative case was run from the restored baseline and returned exit 1 with the named contract reported `BROKEN`: a direct `factory_bridge -> factory_worker` import; a direct `factory_worker -> factory_bridge` import; and a bridge import through a temporary in-package helper that imported `factory_worker` (5 files, 2 dependencies). After removing each fixture, the restored baseline passed again (4 files, 0 dependencies; contract `KEPT`).

Temporary imports, helper, `.venv`, and generated app `__pycache__` directories were removed. The final diff contains only this configuration and this plan; `uv.lock` and both app source trees remain unchanged. After the implementation commit, the configured local CI passed: `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/4145a06febab4b67-A8zOtS/task.json` ran `node --test bootstrap/factory.test.mjs` with 170 passed, 0 failed, and 0 skipped.

## Verification plan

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
