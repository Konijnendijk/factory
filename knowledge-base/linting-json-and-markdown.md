---
type: Guide
title: Linting JSON and Markdown
description: How ESLint checks JSON and Markdown in the filtered working tree.
generated:
  by: openai-codex/gpt-6-luna
  at: "2026-12-03T08:01:15Z"
verified:
  - by: openai-codex/gpt-6-luna
    at: "2026-12-03T08:01:15Z"
---

# Linting JSON and Markdown

ESLint reads JSON and Markdown from the filtered working tree, including dot directories, unstaged edits, and non-ignored untracked files. You do not need to stage a file. The check does not use Git to select paths.

From the repository root, install the locked tools and run the check:

```sh
npm ci
npm run lint:docs
```

The script passes two quoted globs to one ESLint invocation. The recommended plugin presets check JSON and GitHub Flavored Markdown, with YAML front matter enabled. The check treats warnings as failures, disables inline rule overrides, and does not rewrite files.

The standalone configuration reads the root `.gitignore` and also excludes Factory state and installed dependencies. Dagger provides the filtered checkout for the integrated check, including any additional source exclusions. Run `npm run test:lint` to verify the standalone behavior with disposable fixtures; neither check requires Dagger.
