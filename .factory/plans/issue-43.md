# Issue #43: Remove the host-side Dagger SDK group

## Goal and scope

Remove the unused root `ci` dependency group and its README setup instructions. [The Python app skeletons spec](../../specs/python-app-skeletons.md#r5-local-dagger-ci) now calls for the Dagger CLI directly, without a host-side Python launcher. Keep the root `dev` group, toolchain pins, and locked development setup. Do not change Factory's configured check, implement the Dagger module, alter its SDK dependencies, or rewrite historical plans. The Dagger implementation in #31 should not restore the root group.

## Completed

- [x] Removed the root `ci = ["dagger-io"]` group and regenerated the lock using pinned uv 0.13.12 with `uv lock --no-upgrade`. The lock drops `dagger-io` and only packages reachable from that group; the existing `dev` package versions remain unchanged.
- [x] Removed the optional host SDK setup paragraph from `README.md`, retaining the pinned Python and uv guidance and `uv sync --locked --all-packages` command.
- [x] Ran `uv lock --check` successfully.
- [x] Ran `uv sync --locked --all-packages` with Python 3.15.2 in a fresh checkout-local environment. All six development tools (Behave, Hypothesis, Import Linter, mypy, pytest, and Ruff) are installed; `dagger-io` is absent from the environment and root lock.
- [x] Ran configured local CI: 170 passed, 0 failed, 0 skipped. `git diff --check` passed.
- [x] Committed the scoped changes. Post-commit configured local CI passed: 170 passed, 0 failed, 0 skipped. The post-commit lock check and locked sync also passed.

## Final review

- Reviewed the committed diff from `d82ccd1`. Only the root manifest, lock, README, and this plan changed. The Dagger module and Factory's configured check were not changed.
- Checked the retained fresh-sync environment with Python 3.15.2. All six development tools are installed, and `dagger-io` is absent from both the environment and the lock. The manifest and lock list only `dev`.
- Reran configured local CI from the control workspace: 170 passed, 0 failed, 0 skipped. The branch diff passed `git diff --check`.

No implementation or verification steps remain.

## Progress

- Reviewed the clean baseline and plan before editing. Initial status showed `main`; the resulting commit is on the task branch `factory/issue-43`, at the task's recorded start commit as its parent. No existing commits were rewritten.
- The planner noted uv was not on PATH. The pinned uv 0.13.12 executable and Python 3.15.2 were available locally and used for the successful lock and fresh-environment checks.

## Tests

| Check | Level | Expected result |
| --- | --- | --- |
| Manifest and lock review; `uv lock --check` | Configuration | The manifest and lock agree, retain `dev`, and contain neither the `ci` group nor `dagger-io`. |
| `uv sync --locked --all-packages` in a fresh environment | Build integration | Using the repo pins, the documented command succeeds without changing `uv.lock`. Inspect installed distribution metadata in that environment: Behave, Hypothesis, Import Linter, mypy, pytest, and Ruff are present; `dagger-io` is absent. If the checkout already has an environment, use a new checkout-local `UV_PROJECT_ENVIRONMENT` path. |
| README review | Documentation | The locked development setup remains and the host SDK sync instruction is gone. |
| Configured local CI and `git diff --check` | Bootstrap regression and diff review | The existing bootstrap suite passes. The diff has no whitespace errors or changes outside the root manifest, lock, README, and this plan. The bootstrap suite does not verify the Python workspace. |

## Baseline evidence

- `factory/issue-43` started clean at `d82ccd1`, with no commits or changes since `task.start` and no existing plan for #43. That commit is the direct CLI design from #42, so the prerequisite has landed. No Dagger module or check cutover is required for this cleanup.
- The root manifest still declares `ci`. The lock still lists `dagger-io` as a package and in both `ci` metadata sections. The README still recommends `uv sync --locked --only-group ci`.
- Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/7c52de0a48317e06-BzohBX/task.json` from the control workspace on the baseline: 170 passed, 0 failed, 0 skipped. The baseline diff check passed. The Python checks were not run; `uv` was not on the planner's PATH. Locate or provision the pinned uv 0.13.12 and Python 3.15.2 for lock regeneration and verification without changing the repo pins.

## Knowledge-base updates

None. The root README is the only documentation that needs a setup change.
