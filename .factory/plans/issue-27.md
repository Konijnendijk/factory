# Issue #27: Lint tracked working-tree JSON and Markdown with ESLint

## Goal and scope

Check current working-tree bytes for tracked JSON and Markdown files, including files in dot directories and newly staged files. Reject malformed JSON, duplicate JSON keys, and empty GitHub Flavored Markdown links. Accept YAML front matter and do not rewrite files. This task covers the host path selector and the lint stage described in [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting), not Dagger orchestration or the Factory cutover.

The [owner's clarification](https://github.com/Konijnendijk/factory/issues/27#issuecomment-7360477293) limits the selection to real files. Skip missing paths, directories, and symlinks, including paths through symlinked parent directories. The Dagger follow-up (#31) must retain its input exclusions and report any selected path missing from the imported working tree rather than dropping it or importing excluded data.

## Implementation progress

- **Step 1 complete (`9eb538d`):** Added `eslint.config.mjs`, `package.json`, and `package-lock.json` with `eslint@10.16.0`, `@eslint/json@2.1.1`, and `@eslint/markdown@9.0.0`. The flat config checks JSON syntax and duplicate keys, and checks GFM for empty links with YAML front matter enabled. Git ignores `node_modules/`. The implementer reported a successful `npm ci` and explicit dot-directory fixture checks: valid JSON and Markdown passed, and malformed JSON, duplicate keys, and an empty link failed separately. npm reported three low-severity audit findings; no audit fix was applied.
- **Step 2 complete (`757a904`):** Added `tracked_lint_paths` in `ci/check.py`. It invokes `git ls-files -z -- '*.json' '*.md'` without a shell, de-duplicates the NUL-delimited paths without rewriting them, and keeps only existing regular files without symlinked components. Git failures propagate. `ci/test_check.py` covers the selection contract.
- **Checkout review before step 3:** `factory/issue-27` had the two commits above and a plan-only modification recording the next step. The selector existed, but the path list had no consumer.

## Remaining steps

3. **Complete:** Added `lint_tracked_paths` in `ci/check.py`. It accepts the selected paths without running Git, skips an empty list, rejects missing or non-regular paths with their literal path in the diagnostic, and invokes the locally installed ESLint once via Node from the repository root with `--max-warnings=0` and `--` before the exact file arguments. Subprocess failures propagate. Unit tests cover the argument vector and working directory, empty input, missing and directory inputs, and failure propagation. `npm ci` succeeded; a real run on all 33 currently selected tracked JSON/Markdown files passed. The full temporary-checkout lint-rule matrix and knowledge-base documentation remain for step 4. Dagger, Factory integration, and configured checks were not changed.
4. **Next: Verify the selector and invocation together, and document the input rule.** Complete the temporary-checkout tests below. Document the host/stage split in the knowledge base. Run the selector and lint tests separately from configured local CI; the bootstrap suite does not exercise either.

## Tests and evidence

| Level | Cases and assertions |
| --- | --- |
| Temporary Git checkout — selector | Compare the returned paths against fixtures for tracked dot-directory files, newly staged files, and untracked files. Check names with spaces, brackets, non-ASCII text, and a leading dash. Where supported, include newline or other glob-like characters and symlinks. Verify missing paths, directories replacing files, symlinks, and files reachable through symlinked parents are not selected. Check an empty index and verify Git command failure is not treated as an empty result. |
| Unit or component — lint invocation | Assert the repository-root working directory, one invocation, exact file arguments after `--`, zero warning tolerance, no fix flag, and no ESLint invocation for an empty list. Verify a missing or non-file path fails before ESLint can expand it. Verify invocation failures propagate. |
| Temporary Git checkout — installed ESLint | Run `npm ci` and verify clean tracked dot-directory JSON and GFM with YAML front matter pass. Make malformed JSON, duplicate keys, and empty Markdown links as separate unstaged edits. Each case must fail with the expected finding and leave the file bytes unchanged. An untracked file with the same violation must pass until staged, then fail. Use a valid selected filename with glob-like characters and an invalid untracked lookalike to verify literal targeting. |

- **Selector and invocation tests for step 3:** Ran `C:/Users/Geert/AppData/Local/Python/bin/python.exe -B -m unittest -v ci.test_check`: eight tests passed and one skipped (`WinError 1314`, symlink creation unavailable). The first run exposed a test assertion issue because glob brackets are regex metacharacters; the assertion now checks literal inclusion, and the rerun passed.
- **Standalone installed ESLint check:** Ran `npm ci`, selected 33 tracked JSON/Markdown paths, and invoked ESLint through `lint_tracked_paths`; it passed. npm reported three low-severity audit findings; no audit fix was applied.
- **Selector recheck at `757a904`:** Ran `python -B -m unittest -v ci.test_check` with the interpreter below. Four tests passed and one skipped (`WinError 1314`). The missing-file and directory assertions ran before the skip; the file and parent symlink assertions did not run.
- **Configured local CI at `757a904`:** Reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d5feceb0688a7008-Sh2ed8/task.json` from the control workspace. All 170 bootstrap tests passed; none failed or skipped. The lint stage and combined tests remain pending.
- **Local tools:** Node `v25.4.0` and npm `11.7.0` are available. The bare Python launchers fail in this shell, but `C:/Users/Geert/AppData/Local/Python/bin/python.exe` reported Python `3.15.2`. Use a working interpreter for the selector tests.

## Knowledge-base updates

Add a short, indexed entry on JSON and Markdown linting. Explain that the host reads the Git index to select paths while ESLint reads working-tree bytes. A scan can pick up untracked files, and a Git snapshot misses unstaged edits. Document how to run the standalone checks without implying the Dagger runner is available. Link the entry from the knowledge-base index and record the change in the log.
