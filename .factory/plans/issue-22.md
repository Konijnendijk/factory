# Issue #22: Set up the locked uv workspace

## Goal and scope

Create a root-only uv workspace with one committed `uv.lock`. Declare support for Python 3.15 and later and uv 0.13 and later, and record exact toolchain pins for reproducible installs. The [owner's clarification](https://github.com/Konijnendijk/factory/issues/22#issuecomment-7360012945) calls for the listed versions and above. This is the workspace portion of [R1 and the dependency design](../../specs/python-app-skeletons.md#r1-uv-dependency-management). The app tickets add their own manifests and membership and update the shared lock. App entry points, Dockerfiles, static-check configuration, and CI execution are out of scope.

## Progress and remaining steps

- **Baseline:** The checkout was clean at `78625a3` (`task.start`), with no subsequent commits. No root manifest, lock, toolchain pins, or issue plan existed.
- **Release evidence:** The [Python release directory](https://www.python.org/ftp/python/3.15.2/) lists Python 3.15.2, and [PyPI](https://pypi.org/project/uv/0.13.12/) lists uv 0.13.12. Verified the host reports Python 3.15.2 and downloaded the official uv 0.13.12 Windows release binary for generating and checking the lock; uv itself was not on PATH.
- **Review complete:** Read the issue clarifications, this plan, the implementation guidance, PR template, and R1/spec. The pre-existing staged plan is in scope and has been reviewed; implementation remains root-only with apps, Dockerfiles, and CI execution unchanged.
- **Progress:** Confirmed the branch is `factory/issue-22` at `78625a3`; the only pre-existing staged change was this plan. Added the root-only manifest, one lock, `.python-version` (`3.15.2`), `.uv-version` (`0.13.12`), and README guidance. `requires-python = ">=3.15"` and uv `required-version = ">=0.13"` express supported versions. The first clean `uv sync --locked --all-packages` passed with those exact host tool versions and installed the six `dev` tools without Dagger.
- **Progress:** Repeated absent-lock and stale-lock checks against the final manifest in disposable copies. Missing and stale locks each failed with `--locked`; the stale lock's SHA-256 remained unchanged. A fresh `ci`-only sync installed dagger-io 0.21.12 and no dev tools.
- **Next:** Commit the reviewed workspace and plan. Then run configured local CI from the control workspace and confirm the checkout is clean.
- **Reassessment:** Review the committed diff and acceptance evidence, rerun configured local CI, and confirm the checkout is clean before marking ready.

## Tests and evidence

| Check | Level | Expected result |
| --- | --- | --- |
| Clean `uv sync --locked --all-packages` with the exact pins and no existing environment | Build integration | **Passed:** Python 3.15.2 and uv 0.13.12; clean sync exited 0, installed all six `dev` tools and no Dagger SDK, and left the generated lock unchanged. |
| Missing lock, using a separate disposable copy of the workspace | Build integration | **Passed:** exited 1 with `Unable to find lockfile ... but --locked was provided`; no lock was created. |
| Stale lock, using a separate disposable copy with a changed group dependency and an unchanged lock | Build integration | **Passed:** changed Ruff requirement caused exit 1 with `The lockfile ... needs to be updated, but --locked was provided`; before/after SHA-256 matched. |
| Dependency group isolation | Configuration and build integration | **Passed:** a fresh `uv sync --locked --only-group ci` installed dagger-io 0.21.12; Python import checks confirmed all six `dev` tools were absent. |
| Configured local CI | Bootstrap regression | Baseline: ran the configured `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/5a562062c6ee3743-a9GpHN/task.json` from the control workspace. All 170 tests passed with no failures or skips. Rerun after committing; this check does not exercise the Python workspace. |

## Knowledge-base updates

None. Record the workspace setup and toolchain pins in the root README and version files. The spec's testing best-practices entry remains follow-up work.
