# Issue #22: Set up the locked uv workspace

## Goal and scope

Create a root-only uv workspace with one committed `uv.lock`. Declare support for Python 3.15 and later and uv 0.13 and later, and record exact toolchain pins for reproducible installs. The [owner's clarification](https://github.com/Konijnendijk/factory/issues/22#issuecomment-7360012945) calls for the listed versions and above. This is the workspace portion of [R1 and the dependency design](../../specs/python-app-skeletons.md#r1-uv-dependency-management). The app tickets add their own manifests and membership and update the shared lock. App entry points, Dockerfiles, static-check configuration, and CI execution are out of scope.

## Progress and remaining steps

- `57cf4ef` adds the root manifest, one shared lock, both version pins, and README instructions. The manifest declares `requires-python = ">=3.15"` and uv `required-version = ">=0.13"`. The [Python release directory](https://www.python.org/ftp/python/3.15.2/) and [PyPI](https://pypi.org/project/uv/0.13.12/) record the pinned releases.
- `eb48bb9` records the implementation checks. Compared with the original implementation base `78625a3`, the diff contains only the workspace files, README, and this plan. No app manifests, Dockerfiles, or CI configuration changed.
- The original workspace implementation was complete at `eaca7e4`, the start of the PR feedback task. Commit `f619f9e` addresses the selected README feedback. No implementation steps remain.

## PR #38 README feedback

[Review 6177026156](https://github.com/Konijnendijk/factory/pull/38#pullrequestreview-6177026156) has no summary and one [inline request](https://github.com/Konijnendijk/factory/pull/38#discussion_r4790310099): trim the root README to one section on developing and one on running.

- [x] Replace the verbose workspace section in `README.md` with short `Develop` and `Run` sections. In `Develop`, keep the locked setup command, a brief reference to the supported versions and pin files, and clearly label the optional host-only Dagger SDK sync as setup, not an app launch. In `Run`, link to the current bootstrap's setup and run instructions; this branch has no Python app entry points or Dagger CI runner. Keep the existing project navigation without duplicating instructions. Change no manifests, locks, pins, app files, or CI code.
- [x] Verify the README against the selected comment and rerun configured local CI. No new automated tests or knowledge-base updates are needed for the prose change.

**Documentation review:** Verified that `Develop` and `Run` are the only sections, all six links resolve, and `bootstrap/README.md#setup` contains the poller startup instructions. Checked both version ranges, exact pins, and locked setup commands against the manifest, pin files, and lock. The diff from `eaca7e4` touches only `README.md` and this plan, and `git diff --check` passed.

**Local CI:** Independently reran the configured check through `node bootstrap/local-ci.mjs` with the PR feedback task after `f619f9e`: 170 passed, 0 failed, 0 skipped. The suite covers the bootstrap. The README commands were checked against the checkout, not rerun with uv.

## Tests and evidence

| Check | Level | Expected result |
| --- | --- | --- |
| Clean `uv sync --locked --all-packages` with the exact pins and no existing environment | Build integration | **Passed:** Python 3.15.2 and uv 0.13.12; clean sync exited 0, installed all six `dev` tools and no Dagger SDK, and left the generated lock unchanged. |
| Missing lock, using a separate disposable copy of the workspace | Build integration | **Passed:** exited 1 with `Unable to find lockfile ... but --locked was provided`; no lock was created. |
| Stale lock, using a separate disposable copy with a changed group dependency and an unchanged lock | Build integration | **Passed:** changed Ruff requirement caused exit 1 with `The lockfile ... needs to be updated, but --locked was provided`; before/after SHA-256 matched. |
| Dependency group isolation | Configuration and build integration | **Passed:** a fresh `uv sync --locked --only-group ci` installed dagger-io 0.21.12; Python import checks confirmed all six `dev` tools were absent. |
| Manifest, lock, and installed `dev` group | Configuration review | **Passed:** The manifest and lock agree on Python support and both groups. The installed environment uses Python 3.15.2 and the locked versions of all six `dev` tools, with no Dagger SDK. The README matches both version pins. |
| Configured local CI | Bootstrap regression | **Passed after `eb48bb9`:** `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/5a562062c6ee3743-a9GpHN/task.json`; all 170 tests passed, with no failures or skips. This check does not exercise the Python workspace. |

## Knowledge-base updates

None. Record the workspace setup and toolchain pins in the root README and version files. The spec's testing best-practices entry remains follow-up work.
