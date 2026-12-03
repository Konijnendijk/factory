# Issue #27: Lint tracked working-tree JSON and Markdown with ESLint

## Goal and scope

Check current working-tree bytes for tracked JSON and Markdown files, including files in dot directories and newly staged files. Reject malformed JSON, duplicate JSON keys, and empty GitHub Flavored Markdown links. Accept YAML front matter and do not rewrite files. This task covers the host path selector and the lint stage described in [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting), not Dagger orchestration or the Factory cutover.

The [owner's clarification](https://github.com/Konijnendijk/factory/issues/27#issuecomment-7360477293) limits the selection to real files. Skip missing paths, directories, and symlinks, including paths through symlinked parent directories. The Dagger follow-up (#31) must retain its input exclusions and report any selected path missing from the imported working tree rather than dropping it or importing excluded data.

## Implementation progress

- **Step 1 complete (`9eb538d`):** Added `eslint.config.mjs`, `package.json`, and `package-lock.json` with `eslint@10.16.0`, `@eslint/json@2.1.1`, and `@eslint/markdown@9.0.0`. The flat config checks JSON syntax and duplicate keys, and checks GFM for empty links with YAML front matter enabled. Git ignores `node_modules/`. The implementer reported a successful `npm ci` and explicit dot-directory fixture checks: valid JSON and Markdown passed, and malformed JSON, duplicate keys, and an empty link failed separately. npm reported three low-severity audit findings; no audit fix was applied.
- **Step 2 complete (`757a904`):** Added `tracked_lint_paths` in `ci/check.py`. It invokes `git ls-files -z -- '*.json' '*.md'` without a shell, de-duplicates the NUL-delimited paths without rewriting them, and keeps only existing regular files without symlinked components. Git failures propagate. `ci/test_check.py` covers the selection contract.
- **Step 3 complete (`d604d20`):** Added `lint_tracked_paths` in `ci/check.py`. It accepts the selected paths without running Git, skips an empty list, rejects missing or non-regular paths with their literal path in the diagnostic, and invokes the locally installed ESLint once via Node from the repository root with `--max-warnings=0` and `--` before the exact file arguments. Subprocess failures propagate. Unit tests cover the argument vector and working directory, empty input, missing and directory inputs, and failure propagation. The implementer ran `npm ci` successfully; npm reported three low-severity audit findings. Dagger, Factory integration, and configured checks were not changed.

## Step 4 complete (`92471b5`)

Added `ci/test_lint_integration.py`, which creates a temporary Git repository, installs the locked ESLint tools, and exercises the production selector and lint helper together. The tests cover valid dot-directory JSON and GFM with YAML front matter, three separate unstaged violations without file rewrites, and a bracketed untracked invalid file that fails only after staging. Added and indexed `knowledge-base/linting-json-and-markdown.md`, explaining index-based path selection and working-tree bytes. Standalone selector, invocation, and integration tests passed (11 passed, one skipped because Windows symlink creation is unavailable). Configured local CI passed both before and after the implementation commit (170 passed, zero failed or skipped).

## Step 5 complete: Apply the root ESLint rules to every selected file

The standalone invocation now explicitly loads the root `eslint.config.mjs` and negates ESLint's built-in `node_modules/` ignore for supplied paths. Literal paths, the single invocation, zero-warning policy, no-autofix behavior, and empty-list shortcut remain unchanged. Added invocation assertions and disposable-checkout regressions proving an untracked nested config cannot disable duplicate-key checks and a force-staged valid file under `node_modules/` is linted while an untracked malformed sibling is ignored; the selected file also fails on malformed JSON. No Dagger files changed. The first standalone run exposed an index cleanup issue after force-staging a file and then modifying its worktree bytes; the integration fixture now resets its index between cases.

## Step 5 verification

- **Standalone tests:** `C:/Users/Geert/AppData/Local/Python/bin/python.exe -B -m unittest -v ci.test_check ci.test_lint_integration` passed: 13 passed, one skipped because Windows symlink creation is unavailable. The integration checkout's `npm ci` succeeded and reported three low-severity audit findings; none failed.
- **Configured local CI after implementation commit `1624b50`:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d5feceb0688a7008-Sh2ed8/task.json` from the control workspace. All 170 tests passed; none failed or skipped.

## Step 6 complete: Enforce the Markdown rule in the standalone check

Progress: reviewed the current plan and clean product diff. Added `--no-inline-config` to the ESLint invocation and its unit assertion. The disposable-checkout suite now exercises a staged Markdown file whose unstaged bytes include front matter, an empty link, and an ESLint suppression comment; it asserts the rule diagnostic and unchanged bytes. Its npm installer selects the Windows launcher on Windows and invokes `npm ci` directly on POSIX. Updated the lint guide to explain the suppression policy. The plan update already present in the checkout is preserved.

### Step 6 verification

- **Standalone suite:** Independently reran `C:/Users/Geert/AppData/Local/Python/bin/python.exe -B -m unittest -v ci.test_check ci.test_lint_integration` at `c1d9b61`. Of 14 tests, 13 passed and one skipped because Windows symlink creation is unavailable (`WinError 1314`). The disposable checkout's `npm ci` succeeded and reported three low-severity audit findings. The Windows launcher ran; the POSIX launcher was not exercised.
- **Configured local CI:** Independently ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d5feceb0688a7008-Sh2ed8/task.json` from the control workspace after `c1d9b61`. The bootstrap suite passed: 170 passed, zero failed or skipped. The configured command does not run the standalone lint suite.

### Review evidence at `c6a4152`

- The checkout was clean, and `git diff --check 78625a3..HEAD` passed. The history since `78625a3` covers the root configuration and lock, path selection, standalone invocation, documentation, and regression tests. No Dagger or Factory integration changed.
- The standalone suite passed: 13 passed and one skipped (`WinError 1314`, symlink creation unavailable). The clean install reported three low-severity npm audit findings. The configured local CI passed independently (170 passed, zero failed or skipped); it runs the bootstrap suite, not the standalone lint tests.
- In a disposable checkout, the production selector returned the one staged Markdown path, `.factory/guide.md`. Its unstaged working-tree bytes contained YAML front matter, an empty link, and an inline rule suppression. The production helper exited 0. A direct run with the same installed ESLint, root config and path plus `--no-inline-config` exited 1, reported `markdown/no-empty-links` on the selected file, and left its bytes unchanged.
- The POSIX setup issue is from inspection of `ci/test_lint_integration.py`; the standalone suite was rerun on Windows only.

## Reassessment at `c1d9b61`: blocked

The checkout at `c1d9b61` was clean, and `git diff --check 78625a3..HEAD` passed. The two production helpers linted all 34 selected files in the job checkout successfully. No Dagger or Factory orchestration changed.

A Windows directory junction still bypasses the real-file selection rule. In a disposable checkout, the Git index contained only `tracked-parent/data.json`. After replacing `tracked-parent` with a junction to an untracked sibling directory, the selector still returned `tracked-parent/data.json`. ESLint read the malformed JSON in the untracked target, reported a parsing error, and exited 1 without changing its bytes. The parent junction appears as a directory to `os.lstat`, not as a symlink, so the existing component check follows it.

The implementation loop was exhausted at this point; no product changes were made during reassessment.

## Follow-up: Skip Windows directory junctions

The shared file check now rejects a Windows junction before walking into it. Selection skips the redirected path, and the lint helper rejects it if supplied directly. The guide documents both symlinks and junctions.

- **Windows integration regression:** A disposable checkout contains a staged JSON path whose parent is replaced with a junction to malformed, untracked JSON. The new test failed on the old selector. With the fix, the selector passes only the separate regular file to ESLint. Passing the redirected path explicitly fails before Node starts. The untracked file is unchanged.
- **Standalone suite:** 14 passed, one skipped because this Windows account cannot create ordinary symlinks. The junction test ran and passed.
- **Configured local CI:** All 170 bootstrap tests passed.

## Tests and evidence

| Level | Cases and assertions |
| --- | --- |
| Temporary Git checkout — selector | Compare the returned paths against fixtures for tracked dot-directory files, newly staged files, and untracked files. Check names with spaces, brackets, non-ASCII text, and a leading dash. Where supported, include newline or other glob-like characters and symlinks. Verify missing paths, directories replacing files, symlinks, and files reachable through symlinked parents are not selected. Check an empty index and verify Git command failure is not treated as an empty result. |
| Unit or component — lint invocation | Assert the repository-root working directory, one invocation, exact file arguments after `--`, zero warning tolerance, no fix flag, and no ESLint invocation for an empty list. Verify a missing or non-file path fails before ESLint can expand it. Verify invocation failures propagate. |
| Temporary Git checkout — installed ESLint | The test fixture installs the locked tools with `npm ci`, stages valid dot-directory JSON, GFM with YAML front matter, and a valid bracketed filename, then verifies the combined check passes. Separate unstaged malformed JSON, duplicate keys, and empty Markdown links each fail with the expected path and diagnostic and leave working-tree bytes unchanged. An invalid bracketed lookalike passes while untracked and fails after staging. |

- **Checkout review at `d604d20`:** The branch was clean before this plan update. The three commits since the task start (`78625a3`) cover configuration, selection, and invocation. `git diff --check` from task start to `HEAD` passed. The combined fixture tests and knowledge-base entry are not present yet.
- **Selector and invocation recheck at `d604d20`:** Ran `C:/Users/Geert/AppData/Local/Python/bin/python.exe -B -m unittest -v ci.test_check`: eight passed and one skipped (`WinError 1314`, symlink creation unavailable). The missing-file and directory assertions ran before the skip; the file and parent symlink assertions did not run.
- **Standalone lint recheck at `d604d20`:** Used the installed tools to select and lint all 33 currently tracked and present JSON/Markdown files through the two helpers; the run passed. This checks clean repository inputs, not the pending negative fixtures.
- **Configured local CI at `d604d20`:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d5feceb0688a7008-Sh2ed8/task.json` from the control workspace. All 170 bootstrap tests passed; none failed or skipped.
- **Standalone tests for step 4:** Ran `C:/Users/Geert/AppData/Local/Python/bin/python.exe -B -m unittest -v ci.test_check ci.test_lint_integration`: 11 passed and one skipped (`WinError 1314`, symlink creation unavailable). The integration fixture's `npm ci` succeeded and reported three low-severity audit findings; none failed.
- **Review at `4951ba3`:** The checkout was clean, and `git diff --check 78625a3..HEAD` passed. The configured local CI command passed independently (170 passed, zero failed or skipped). The standalone tests also passed independently (11 passed, one skipped with `WinError 1314`). Local CI runs the bootstrap suite, not the standalone lint tests.
- **Standalone regression probes at `4951ba3`:** With only `nested/data.json` staged, the helper rejected a duplicate key (exit 1). Adding an untracked nested `eslint.config.mjs` that disabled just `json/no-duplicate-keys` made the same tracked bytes pass (exit 0). In another input case, the selector returned `node_modules/selected.json` after it was force-staged, but ESLint ignored the valid JSON and failed on the resulting warning (exit 1). These probes used the locked tools in a disposable Git checkout and did not change product files.
- **Candidate command probe:** Adding `--config eslint.config.mjs --ignore-pattern '!**/node_modules/'` to a direct invocation fixed both cases. The root duplicate-key rule ran despite the nested config. The selected dependency-directory file passed when valid and reported a parsing error when malformed. Its malformed unselected sibling did not affect the result. The production helper and automated coverage now implement this behavior.
- **Local tools:** Node `v25.4.0` and npm `11.7.0` are available. The bare Python launchers fail in this shell, but `C:/Users/Geert/AppData/Local/Python/bin/python.exe` reported Python `3.15.2`. Use a working interpreter for the selector tests.

## Knowledge-base updates

Added [Linting tracked JSON and Markdown](../../knowledge-base/linting-json-and-markdown.md), indexed it in [the knowledge-base index](../../knowledge-base/index.md), and recorded it in [the change log](../../knowledge-base/log.md). The entry distinguishes index-based path selection from working-tree content reads and documents the standalone tests without implying Dagger is available.
