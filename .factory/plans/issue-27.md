# Issue #27: Lint tracked working-tree JSON and Markdown with ESLint

## Goal and scope

Check current working-tree bytes for tracked JSON and Markdown files, including files in dot directories and newly staged files. Reject malformed JSON, duplicate JSON keys, and empty GitHub Flavored Markdown links. Accept YAML front matter and do not rewrite files. This task covers the host path selector and the lint stage described in [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting), not Dagger orchestration or the Factory cutover.

The [owner's clarification](https://github.com/Konijnendijk/factory/issues/27#issuecomment-7360477293) limits the selection to real files. Skip missing paths, directories, and symlinks, including paths through symlinked parent directories. The Dagger follow-up (#31) must retain its input exclusions and report any selected path missing from the imported working tree rather than dropping it or importing excluded data.

## Implementation progress

- **Step 1 complete:** Added the root ESLint flat config and locked npm dependencies (`eslint@10.16.0`, `@eslint/json@2.1.1`, and `@eslint/markdown@9.0.0`); enabled JSON parsing and duplicate-key errors, GFM with YAML front matter, and empty-link errors. Added `node_modules/` to `.gitignore`. `npm ci` passed. Explicit fixtures in a dot directory verified clean JSON and front matter Markdown pass; malformed JSON, duplicate JSON keys, and an empty GFM link each fail as expected. npm reported three low-severity audit findings; no audit fix was applied. The selector and lint invocation remain for later steps.
- The checkout's current branch is `factory/issue-27`, matching the task metadata.

## Remaining steps

1. **Complete:** Add root `eslint.config.mjs`, `package.json`, and `package-lock.json`. Lock ESLint and both language plugins. Configure strict JSON with duplicate-key checking and GitHub Flavored Markdown with YAML front matter and empty-link checking. Apply only the required checks, including in dot directories. Ignore the local npm install directory in Git. Verify a locked install and exercise both languages with explicit file paths.
2. Add the host selector for `ci/check.py`. From the repository root, run `git ls-files -z -- '*.json' '*.md'` without a shell. Decode and split the NUL-delimited output without trimming or shell expansion. Return only distinct, literal repository-relative paths to existing regular files; do not read Git blobs or pass index metadata. Propagate Git failures rather than treating them as empty input.
3. Add the standalone lint stage for #31 to call. After `npm ci`, run the installed ESLint once from the repository root with the supplied literal paths, `--max-warnings=0`, and no `--fix`. Prevent filenames from being interpreted as options or patterns. Skip ESLint if the list is empty. Do not change Factory's configured checks or add Dagger session code.
4. Complete the temporary-checkout tests and document the input rule and the host/stage split. Run the new tests and configured local CI separately; the bootstrap suite does not exercise ESLint.

## Tests and evidence

| Level | Cases and assertions |
| --- | --- |
| Temporary Git checkout — selector | Compare the returned paths against fixtures for tracked dot-directory files, newly staged files, and untracked files. Check names with spaces, brackets, non-ASCII text, and a leading dash. Where supported, include newline or other glob-like characters and symlinks. Verify missing paths, directories replacing files, symlinks, and files reachable through symlinked parents are not selected. |
| Unit or component — lint invocation | Assert the repository-root working directory, one invocation, exact file arguments, zero warning tolerance, no fix flag, and no ESLint invocation for an empty list. Verify invocation failures propagate. |
| Temporary Git checkout — installed ESLint | Run `npm ci` and verify clean tracked dot-directory JSON and GFM with YAML front matter pass. Make malformed JSON, duplicate keys, and empty Markdown links as separate unstaged edits. Each case must fail with the expected finding and leave the file bytes unchanged. An untracked file with the same violation must pass until staged, then fail. Use a valid selected filename with glob-like characters and an invalid untracked lookalike to verify literal targeting. |

- **Baseline:** The checkout was clean at `78625a3bbab7a988bb7786bc45f4d20b7da00048`. No commits follow `task.start`, and the checkout has no lint manifests, `ci/` implementation, or previous plan for #27.
- **Configured local CI:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/d5feceb0688a7008-Sh2ed8/task.json` from the control workspace. All 170 bootstrap tests passed; none failed or skipped. The #27 checks remain unimplemented.
- **Local tools:** Node `v25.4.0` and npm `11.7.0` are available. The bare Python launchers fail in this shell, but `C:/Users/Geert/AppData/Local/Python/bin/python.exe` reported Python `3.15.2`. Use a working interpreter for the selector tests.

## Knowledge-base updates

Add a short, indexed entry on JSON and Markdown linting. Explain that the host reads the Git index to select paths while ESLint reads working-tree bytes. A scan can pick up untracked files, and a Git snapshot misses unstaged edits. Document how to run the standalone checks without implying the Dagger runner is available. Link the entry from the knowledge-base index and record the change in the log.
