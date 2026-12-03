---
type: Guide
title: Linting tracked JSON and Markdown
description: How the host selects tracked lint paths and ESLint reads their current working-tree contents.
generated:
  by: openai-codex/gpt-6-luna
  at: "2026-12-03T08:01:15Z"
verified:
  - by: openai-codex/gpt-6-luna
    at: "2026-12-03T08:01:15Z"
---

# Linting tracked JSON and Markdown

The host uses `git ls-files` to choose which JSON and Markdown paths to lint. ESLint then reads each selected path from the working tree. This split keeps untracked files out of the check while still catching unstaged edits to tracked files. Reading a Git snapshot instead would miss those working-tree edits, and asking ESLint to scan directories could include untracked files.

The host passes literal paths to ESLint. It does not pass file contents or Git metadata. The selector skips missing paths and directories. It also skips paths that are symlinks or pass through symlinks or Windows directory junctions. The lint helper runs the installed ESLint once from the repository root with no autofix and disables inline ESLint configuration, so comments in a file cannot suppress required rules. An empty path list skips ESLint.

## Run the standalone checks

From the repository root, install the locked dependencies and run the selector, invocation, and temporary-checkout tests:

```sh
npm ci
python -B -m unittest -v ci.test_check ci.test_lint_integration
```

The temporary-checkout tests install the same locked ESLint tools in a disposable Git repository. They verify valid dot-directory JSON and Markdown with YAML front matter, unstaged JSON and Markdown errors (including an empty Markdown link with a suppression comment) without file rewrites, and the difference between an untracked invalid file and that same staged file. These checks exercise the host helpers and ESLint directly; they do not require or run the Dagger runner.
