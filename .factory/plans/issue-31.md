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

## PR #49 feedback: Dagger 1.0 migration

### Goal and constraints

Address the [triggering Conversation comment](https://github.com/Konijnendijk/factory/pull/49#issuecomment-7454004090): pin the CLI and engine to `v1.0.0-beta.31`, use reusable Dagger modules where they fit, and reduce duplicated image pins and Docker context ignore rules. Preserve the no-argument `dagger call verify` entry point, pre-import filtering, locked checks, and check-before-build ordering. Keep both standalone Dockerfile builds, their per-app source boundaries, and in-engine archive materialization. Do not change Factory's configured check or add the Compose stage.

### Remaining feedback steps

1. [x] **Migrate the workspace to beta.31 without changing check behavior.** Use the [versioned CLI distribution and checksums](https://dl.dagger.io/dagger/releases/1.0.0-beta.31/checksums.txt) and follow the [Dagger migration guide](https://docs.dagger.io/migrate-to-v1/). Replace `dagger.json` with the workspace and module manifests, wire the main module for root invocation without `-m`, and regenerate the Python bindings and SDK lock with the pinned CLI. Commit the generated files and Dagger lock as applicable. Update the engine pin and README. On the supported WSL 2 and Docker Desktop setup, confirm the CLI and engine versions and run the existing `verify` pipeline to establish the migration baseline. Do not introduce optional runner modules or refactor the Dockerfiles in this step.
2. [x] **Evaluate and adopt a pinned runner for Python checks where it fits.** Start with the [official Ruff module at v0.2.0](https://github.com/dagger/python/tree/v0.2.0/ruff). It accepts a custom container, so test whether it can use Ruff from Factory's existing digest-pinned, locked uv environment without adding a separate tool pin or install. Pass a synthetic workspace from the already-filtered snapshot (`source.as_workspace()`), not the live host workspace. Keep lint scoped to `apps` and `tests`, retain the non-rewriting format check, and await the check result inside `verify` so a finding stops both builds. Pin and commit the module and generated artifacts only if the beta.31 integration meets these constraints. Otherwise retain the current commands and record the reason. Keep pytest and mypy on the existing locked runner unless a module can avoid their separate dependency resolution (see the source review below). Leave Docker pin and context changes for step 3.
3. [ ] **Reduce duplicated pins and Docker context rules.** Prefer an existing, canonical image reference shared by checks and builds when practical. Keep digest pins and preserve root-context `docker build -f` and Hadolint for both app Dockerfiles. The app ignore files share the manifest and cache rules but admit different app source trees. Reduce duplication only if both Docker and pinned Dagger still enforce the intended per-app build input. Docker context ignores do not replace Git-ignore handling or the pre-import state/cache exclusions. Document any duplication that must remain to preserve those boundaries or avoid a host launcher.
4. [ ] **Reverify the final pipeline and update developer instructions.** Update `README.md` with the beta setup and any changed pin or filter locations. No new knowledge-base entry is needed for this feedback; #34 remains separate.

### Feedback verification

| Check | Level | Expected result |
| --- | --- | --- |
| Version pin and workspace migration | Dagger integration | Confirm the CLI and engine both report beta.31. The root command discovers the main module without `-m` or a legacy manifest. Generation is repeatable with the pinned SDK and workspace inputs. |
| Filtering, ordering, and failures | Dagger and container integration | Rerun the original verification cases on beta.31. First inspect the imported source in an ordinary checkout and a linked worktree. Unstaged and non-ignored untracked dot-directory files must enter the check; Git metadata, Factory local state, dependency and cache directories, and a nested Git-ignored file must not. Confirm a clean run, unchanged uv/npm locks, and nonzero exits with no app builds for bad locks, lint or test failures, and import or engine failures. Confirm a lint-clean build failure still returns nonzero. |
| Runner module parity | Dagger and container integration | Test against the filtered snapshot and the tool version from `uv.lock`. Run root `dagger call verify` clean and with an untracked finding in scope, including a finding next to a nested Ruff configuration. Confirm that each finding returns nonzero before either app build, lint and format checks do not rewrite files, and both app dependency locks are unchanged. Adopt a module only if these checks pass without extra package resolution or Dagger-in-Dagger. |
| Shared pins and Docker contexts | Static and build integration | Review the effective image digests and context rules. Build both app Dockerfiles with the documented Docker commands and through Dagger. Verify each build keeps the required manifests and excludes the other app's sources and generated files from its context. Verify the Dagger run produces two nonempty Linux amd64 archives without host export or publishing. |
| Configured local CI | Bootstrap regression | Run the exact task launcher from the control workspace. The Node suite must pass and Factory's check must remain unchanged. The Node suite does not verify the Dagger migration. |

### Feedback baseline evidence

- The feedback checkout started clean at `987a86f`, matching `task.start`. There are no commits since that SHA. The branch contains the original implementation (`13748b5`) and its verification record (`987a86f`). The original Dagger results above apply to v0.21.12, not beta.31.
- The current `dagger.json`, engine guard, and README still pin v0.21.12. The handwritten module duplicates the Python and uv image references from both app Dockerfiles. The two Dockerfile-specific ignore files differ only in which app's `src` they include; neither serves as the Dagger pre-import filter.
- The planner ran the exact configured local CI launcher for this feedback task. All 170 bootstrap tests passed, with no failures or skips. The PR range passed `git diff --check`, and `.factory/config.json` has no PR diff.
- Docker client and server reported 29.1.3, the server reported `linux/amd64`, and Debian WSL is available. The [Dagger install documentation](https://docs.dagger.io/getting-started/install/) identifies beta.31, and the published checksums list its Linux amd64 archive. The planner did not run beta.31.

### Step 1 results

- Verified the published Linux amd64 CLI archive against the official SHA-256 list. On Debian WSL 2 with Docker Desktop 29.1.3, the CLI reported `v1.0.0-beta.31` and the engine reported `v1.0.0-beta.31+04ffbcb4`. The engine guard compares the release version, ignoring SemVer build metadata.
- The CLI's migration preview kept the module manifest at the root, where its SDK generation scope targeted the app dependency workspace. Moved the module manifest and SDK scope to `ci/dagger` and set that module as the workspace main. `dagger generate -y` regenerated the SDK, core client, and module `uv.lock`. Repeating generation with `--require-load` left the artifacts and `dagger.lock` unchanged.
- The old `workspace` function argument conflicted with the CLI's `--workspace` flag. `verify` now gets the current workspace from the API and disables function-result caching so later calls read working-tree edits. The pipeline and standalone ESLint both exclude the generated SDK and client. Check commands keep Dagger-in-Dagger disabled.
- From the root, `dagger call verify` passed the locked installs, static checks (including Hadolint), and all four unit examples before the app builds. It materialized both Linux amd64 archives in Dagger: bridge 45,432,832 bytes and worker 45,432,832 bytes. The app `uv.lock` and `package-lock.json` hashes did not change. Standalone `npm run lint:docs` also passed.
- An untracked malformed JSON file in a dot directory made a subsequent invocation fail before either app build. After removing that file, equivalent files under a nested Git ignore rule and `node_modules` did not stop verification. The broader linked-worktree and failure-case retest remains for final pipeline verification. Runner modules and Docker deduplication are still pending.

### Planner reassessment after step 1

- `2233220` is the only commit since feedback start `987a86f`. The checkout was clean before this plan update. The feedback range passed `git diff --check`; the app `uv.lock`, `package-lock.json`, and Factory configuration have no feedback diff. The planner reran the exact configured local CI launcher: all 170 tests passed with no failures or skips. This confirms the bootstrap check, not the Dagger pipeline. The beta.31 pipeline results above are from the implementation step.
- The tagged [pytest source](https://github.com/dagger/python/blob/v0.2.0/pytest/main.dang) uses the [shared pyproject runner](https://github.com/dagger/python/blob/v0.2.0/pyproject/main.dang). A custom base supplies Python and uv, but the module still prepares its own environment and resolves pytest with `uv run --with`, even with tracing disabled. The same shared environment model applies to mypy. That is not equivalent to running only tools installed by Factory's locked sync. Ruff accepts a custom container with Ruff already installed, so it is the better candidate for a parity check. The generated beta.31 client exposes `Directory.as_workspace()` for passing an already-imported directory to a workspace-only API. Neither the module integration nor its failure behavior had been tested at that point.

### Step 2 results: keep the existing Ruff runner

- Dagger beta.31 loaded the official Ruff module at `v0.2.0`. The trial passed the already-filtered snapshot through `source.as_workspace()` and used Ruff 0.17.6 from the existing digest-pinned container's locked uv environment. The trial awaited the module's lint result and kept `ruff format --check` on the existing runner.
- Root `dagger call verify` passed clean and with Ruff violations in an out-of-scope file and a Git-ignored file under `tests`. An untracked `F401` violation under `tests` returned exit 1 before either app build. A format-only violation also returned exit 1 before either build. Neither check rewrote the fixtures, and the app dependency locks were unchanged.
- **The module did not preserve lint scope.** Adding a `ruff.toml` beside the same untracked `F401` violation under `tests` made the trial pass and build both images. The [Ruff module](https://github.com/dagger/python/blob/v0.2.0/ruff/main.dang) appends `--exclude` flags for nested projects to the root lint call. Its `scope` selects project roots, not file paths, and its extra path arguments are relative to each project's workdir. The existing `ruff check apps tests` rejected the nested finding with exit 1 before either build. It also rejected the ordinary lint and format fixtures without rewriting them.
- Restored the existing runner and removed the trial dependency and generated client. A clean root run passed all checks and materialized both 45,432,832-byte Linux amd64 archives without changing the app locks. Docker pin and context deduplication remains step 3.
