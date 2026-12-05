# Issue #31: Run locked checks and build both images through Dagger

## Goal and scope

Implement the checks and builds portion of [R5 and AC4](../../specs/python-app-skeletons.md#r5-local-dagger-ci). From the repository root, `dagger call verify` must use the current working tree, run the locked checks, and materialize both app image archives in Dagger on the same platform. Any required stage failure must report an error and return nonzero.

Use the existing uv workspace, app Dockerfiles, ESLint invocation, unit tests, and Hadolint runner. Do not add a host launcher, require host Python, use the Git index to select lint paths, publish images, or require host archive exports. Leave the isolated smoke stage (#32), Factory cutover (#33), and indexed testing guide (#34) out of scope. The issue clarification only requires validation on the initial host platform.

## Remaining steps

1. [x] Pin Dagger CLI and engine v0.21.12, commit the module configuration and generated Python bindings, and use `Workspace.directory` with pre-import `.gitignore` filtering and explicit exclusions.
2. [x] Run locked uv and npm installs, Ruff lint and format, mypy, Import Linter, pytest, ESLint, and the existing Hadolint runner in digest-pinned environments. Keep generated files out of the shared build input.
3. [x] Build both Dockerfiles from the same filtered snapshot using Dagger on Linux amd64. Await all checks before building and materialize both archives without exporting or publishing them.
4. [x] Document the command, pinned tools, and Docker requirements. Verify clean and failing runs, and leave Factory’s check unchanged.

## Verification plan

| Check | Level | Expected result |
| --- | --- | --- |
| No-argument input in an ordinary checkout and a linked worktree | Dagger integration | Inspect the directory received by the engine and confirm filtering happens at import. `.factory/config.json`, unstaged edits, and non-ignored untracked dot-directory files are present. A `.git` directory or worktree `.git` pointer, Factory local state, generated dependencies and caches, and files excluded by Git ignore rules are absent. Include a nested ignore fixture and its non-ignored control. |
| Source import and engine initialization failures | Dagger integration | Independently exercise a controlled source import failure and a failed engine connection. Each reports an error, returns nonzero, and does not start app builds. |
| Fresh locked install and bad lock inputs | Container integration | A fresh run uses both committed locks without rewriting them. Remove and corrupt each lock separately and check that verification returns nonzero before either app build. Check a stale Python lock and a mismatched npm manifest and lock as well. |
| Static checks and unit suite | Static, unit, and container integration | Clean runs pass Ruff lint and format, mypy, Import Linter, ESLint, Hadolint, and all four existing unit examples. Independently introduce an unstaged ESLint finding in a tracked dot-directory file, a finding in a non-ignored untracked file, a Hadolint warning, and a failing unit assertion. Each reports the expected failure, returns nonzero, and starts neither app build. Equivalent ESLint findings in excluded paths do not fail verification. Lint does not rewrite files. |
| Build ordering and materialized archives | Dagger integration | A passing run completes checks before either app build and materializes two nonempty archives for the same Linux platform. In a separate run, make an app build fail after its Dockerfile passes Hadolint. Confirm verification reports the failed build and returns nonzero. Archive loading and nested-daemon compatibility belong to #32. |
| Configured local CI | Bootstrap regression | Run the exact task launcher from the control workspace. The configured Node suite must pass, but it does not exercise Dagger. |

## Baseline evidence

- `factory/issue-31` started clean at `6cbacfe`, exactly `task.start`. There are no implementation commits since the start, and no existing plan or Dagger module for this issue.
- The prerequisites are present: the workspace and `uv.lock`, both digest-pinned app Dockerfiles, Ruff/mypy and Import Linter configuration, `npm run lint:docs` and `package-lock.json`, the four unit examples, and the Hadolint 2.15.1 runner. ESLint uses quoted globs, not an index-based selector; Dagger still needs its own pre-import source boundary.
- The planner ran the exact configured local CI launcher before implementation. All 170 bootstrap tests passed, with no failures or skips. Baseline `git diff --check` passed.
- Docker client and server both report 29.1.3, and the server reports `linux/amd64`. No `dagger` executable was found on the planner's `PATH`. No Dagger checks or builds have run for this issue yet.

## Results

- The native Windows CLI timed out under MINGW. The checksum-verified Linux amd64 v0.21.12 CLI worked under Debian WSL 2 with Docker Desktop 29.1.3 and the matching Dagger v0.21.12 engine.
- Dagger's host file sync kept `.factory/config.json`, its unstaged contents, and an untracked dot-directory file in both ordinary and linked checkouts. It excluded root/nested Git metadata, Factory local state, nested dependencies and caches, and the file matched by the fixture's nested `.gitignore`.
- The clean checkout and linked worktree passed the locked checks, all four Python tests, and both app builds. The worktree run with invalid JSON in excluded paths still passed and both lockfile hashes were unchanged. Dagger materialized a nonempty archive for each Linux amd64 image after Hadolint completed.
- An unreadable source directory and a missing Docker socket each stopped the command with diagnostics and no app builds. Missing, malformed, and stale variants of each lock, an unstaged JSON error, an untracked JSON error, a failing unit test, and a Hadolint warning also failed before any app build. Finally, a missing `COPY` source passed lint but failed the bridge build, as expected. All fixtures were disposable.
- Configured local CI passed all 170 bootstrap tests. Ruff lint and format passed on the handwritten module, `git diff --check` passed, and `.factory/config.json` was unchanged.

## Documentation and knowledge base

The developer instructions are in `README.md`. The smoke stage (#32), Factory cutover (#33), and indexed testing guide (#34) remain separate.
