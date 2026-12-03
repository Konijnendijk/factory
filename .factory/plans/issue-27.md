# Issue #27: Lint tracked working-tree JSON and Markdown with ESLint

## Goal and scope

Check current working-tree bytes for tracked JSON and Markdown files, including files in dot directories and newly staged files. Reject malformed JSON, duplicate JSON keys, and empty GitHub Flavored Markdown links. Accept YAML front matter and do not rewrite files. This task covers the host path selector and the lint stage described in [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting), not Dagger orchestration or the Factory cutover.

The [owner's clarification](https://github.com/Konijnendijk/factory/issues/27#issuecomment-7360477293) limits the selection to real files. Skip missing paths, directories, and symlinks, including paths through symlinked parent directories. The Dagger follow-up (#31) must retain its input exclusions and report any selected path missing from the imported working tree rather than dropping it or importing excluded data.

## Implementation progress

- **Step 1 complete (`9eb538d`):** Added `eslint.config.mjs`, `package.json`, and `package-lock.json` with `eslint@10.16.0`, `@eslint/json@2.1.1`, and `@eslint/markdown@9.0.0`. The flat config checks JSON syntax and duplicate keys, and checks GFM for empty links with YAML front matter enabled. Git ignores `node_modules/`. The implementer reported a successful `npm ci` and explicit dot-directory fixture checks: valid JSON and Markdown passed, and malformed JSON, duplicate keys, and an empty link failed separately. npm reported three low-severity audit findings; no audit fix was applied.
- **Step 2 complete (`757a904`):** Added `tracked_lint_paths` in `ci/check.py`. It invokes `git ls-files -z -- '*.json' '*.md'` without a shell, de-duplicates the NUL-delimited paths without rewriting them, and keeps only existing regular files without symlinked components. Git failures propagate. `ci/test_check.py` covers the selection contract.
- **Step 3 complete (`d604d20`):** Added `lint_tracked_paths` in `ci/check.py`. It accepts the selected paths without running Git, skips an empty list, rejects missing or non-regular paths with their literal path in the diagnostic, and invokes the locally installed ESLint once via Node from the repository root with `--max-warnings=0` and `--` before the exact file arguments. Subprocess failures propagate. Unit tests cover the argument vector and working directory, empty input, missing and directory inputs, and failure propagation. The implementer ran `npm ci` successfully; npm reported three low-severity audit findings. Dagger, Factory integration, and configured checks were not changed.

## Step 4 verification

- Added `ci/test_lint_integration.py`, which creates a temporary Git repository, installs the locked ESLint tools, and exercises the production selector and lint helper together. The tests cover valid dot-directory JSON and GFM with YAML front matter, three separate unstaged violations without file rewrites, and a bracketed untracked invalid file that fails only after staging. Added and indexed `knowledge-base/linting-json-and-markdown.md`, explaining index-based path selection and working-tree bytes. Standalone selector, invocation, and integration tests passed (11 passed, one skipped because Windows symlink creation is unavailable). Configured local CI passed before commit (170 passed, zero failed or skipped). The commit and post-commit CI run remain.

## Remaining step

4. **Complete verification and commit.** Run configured local CI before committing, commit the tests, knowledge-base updates, and plan update on the current branch, then rerun configured local CI after the commit.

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
- **Local tools:** Node `v25.4.0` and npm `11.7.0` are available. The bare Python launchers fail in this shell, but `C:/Users/Geert/AppData/Local/Python/bin/python.exe` reported Python `3.15.2`. Use a working interpreter for the selector tests.

## Knowledge-base updates

Added [Linting tracked JSON and Markdown](../../knowledge-base/linting-json-and-markdown.md), indexed it in [the knowledge-base index](../../knowledge-base/index.md), and recorded it in [the change log](../../knowledge-base/log.md). The entry distinguishes index-based path selection from working-tree content reads and documents the standalone tests without implying Dagger is available.
