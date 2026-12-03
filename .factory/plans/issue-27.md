# Issue #27: Lint tracked working-tree JSON and Markdown with ESLint

## Goal and scope

Check current working-tree bytes for tracked JSON and Markdown files, including files in dot directories and newly staged files. Reject malformed JSON, duplicate JSON keys, and empty GitHub Flavored Markdown links. Accept YAML front matter and do not rewrite files. This task covers the host path selector and the lint stage described in [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting), not Dagger orchestration or the Factory cutover.

The [owner's clarification](https://github.com/Konijnendijk/factory/issues/27#issuecomment-7360477293) limits the selection to real files. Skip missing paths, directories, and symlinks, including paths through symlinked parent directories. The Dagger follow-up (#31) must retain its input exclusions and report any selected path missing from the imported working tree rather than dropping it or importing excluded data.

## Implementation progress

- **Step 1 complete (`9eb538d`):** Added `eslint.config.mjs`, `package.json`, and `package-lock.json` with `eslint@10.16.0`, `@eslint/json@2.1.1`, and `@eslint/markdown@9.0.0`. The flat config checks JSON syntax and duplicate keys, and checks GFM for empty links with YAML front matter enabled. Git ignores `node_modules/`. The implementer reported a successful `npm ci` and explicit dot-directory fixture checks: valid JSON and Markdown passed, and malformed JSON, duplicate keys, and an empty link failed separately. npm reported three low-severity audit findings; no audit fix was applied.
- **Checkout review:** `factory/issue-27` was clean before this plan update. The ESLint setup is the only commit since `task.start` (`78625a3`). There is no tracked `ci/` implementation yet, so the fixture results verify the lint rules but not file selection or the lint stage.

## Remaining steps

2. **Complete:** Added `tracked_lint_paths` in `ci/check.py`. It invokes `git ls-files -z -- '*.json' '*.md'` without a shell, preserves literal NUL-delimited paths, de-duplicates them, and keeps only existing regular files without symlinked components. Git failures propagate. Five temporary-checkout tests cover dot-directory files, newly staged files, untracked exclusion, literal names, deleted paths, directory replacements, empty indexes, and Git failure. File and directory symlink checks are present but skipped here because Windows symlink creation requires a privilege unavailable in this environment.
3. **Next: Add the standalone lint stage for #31 to call.** After `npm ci`, run the installed ESLint once from the repository root with the selected paths, `--max-warnings=0`, and no `--fix`. Skip ESLint if the list is empty. Prevent filenames from being interpreted as options or patterns: ESLint treats existing regular files as literal but can treat missing glob-like arguments as patterns. Verify the invocation and failure behavior. Do not change Factory's configured checks or add Dagger session code.
4. **Verify the two pieces together and document the input rule.** Complete the temporary-checkout tests for working-tree edits, literal names, and staging. Document the host/stage split in the knowledge base. Run the new tests and configured local CI separately; the bootstrap suite does not exercise ESLint.

## Tests and evidence

| Level | Cases and assertions |
| --- | --- |
| Temporary Git checkout — selector | Compare the returned paths against fixtures for tracked dot-directory files, newly staged files, and untracked files. Check names with spaces, brackets, non-ASCII text, and a leading dash. Where supported, include newline or other glob-like characters and symlinks. Verify missing paths, directories replacing files, symlinks, and files reachable through symlinked parents are not selected. Check an empty index and verify Git command failure is not treated as an empty result. |
| Unit or component — lint invocation | Assert the repository-root working directory, one invocation, exact file arguments, zero warning tolerance, no fix flag, and no ESLint invocation for an empty list. Verify invocation failures propagate. |
| Temporary Git checkout — installed ESLint | Run `npm ci` and verify clean tracked dot-directory JSON and GFM with YAML front matter pass. Make malformed JSON, duplicate keys, and empty Markdown links as separate unstaged edits. Each case must fail with the expected finding and leave the file bytes unchanged. An untracked file with the same violation must pass until staged, then fail. Use a valid selected filename with glob-like characters and an invalid untracked lookalike to verify literal targeting. |

- **Configured local CI after step 1:** Reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d5feceb0688a7008-Sh2ed8/task.json` from the control workspace at `9eb538d`. All 170 bootstrap tests passed; none failed or skipped. Selector tests now pass locally; the symlink-specific test skips because Windows symlink creation is not permitted in this environment. The lint stage and combined tests remain pending.
- **Local tools:** Node `v25.4.0` and npm `11.7.0` are available. The bare Python launchers fail in this shell, but `C:/Users/Geert/AppData/Local/Python/bin/python.exe` reported Python `3.15.2`. Use a working interpreter for the selector tests.

## Knowledge-base updates

Add a short, indexed entry on JSON and Markdown linting. Explain that the host reads the Git index to select paths while ESLint reads working-tree bytes. A scan can pick up untracked files, and a Git snapshot misses unstaged edits. Document how to run the standalone checks without implying the Dagger runner is available. Link the entry from the knowledge-base index and record the change in the log.
