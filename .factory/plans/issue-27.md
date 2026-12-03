# Issue #27: Lint JSON and Markdown with ESLint

## Goal and scope

Implement [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting) as revised by #42: one ESLint invocation over the filtered working tree, including dot directories, unstaged edits, and non-ignored untracked files. Dagger source filtering and integration belong to #31. The Factory check is unchanged.

For the [selected PR #39 review](https://github.com/Konijnendijk/factory/pull/39#discussion_r4791312349), put the developer lint instructions under `## Develop` in the root [README](../../README.md), not in the knowledge base. This feedback changes documentation only; other reviews and comments do not expand its scope.

## Implementation

- Merged current `main` into PR #39 without rewriting the existing review branch. Replaced the earlier Git-index selector and Python lint helper with `npm run lint:docs`, which passes two quoted globs to the installed ESLint.
- Applied both recommended presets, with GitHub Flavored Markdown and YAML front matter. The only rule adjustments accommodate the generated npm lockfile's root key and OKF metadata titles; duplicate-key and real multiple-heading checks remain enabled.
- Read the root `.gitignore` and explicitly excluded Factory state and dependency directories.

## PR #39 review: Move the lint instructions into the README

- Moved the lint instructions under `## Develop` in the root README, after Python setup. The section gives the locked ESLint tools' Node.js requirement, the root-level commands, the working-tree scope and exclusions, and the optional fixture command. It points to #31 for Dagger integration.
- Removed the standalone knowledge-base guide, its index and change log entries, and the resulting empty date heading. No new knowledge-base entry was needed. The ESLint config, fixture tests, scripts, lockfile, and Factory configuration were unchanged.

## Remaining work

None for the selected review. Commit `d2958d1` implements the documentation move. Dagger integration and source filtering remain in #31.

## Verification evidence

- Checked the README commands against `package.json`, the Node.js versions against `package-lock.json`, and the documented scope against `eslint.config.mjs`. No tracked references to the deleted guide remained. `git diff --check` passed.
- During implementation, `npm ci` passed on Node.js 25.4.0 with npm 11.7.0. The install reported three low-severity advisories; dependencies were not changed in this documentation step.
- After `d2958d1`, `npm run lint:docs` passed on the checkout. `npm run test:lint` passed all seven fixture cases, covering dot directories, front matter, GFM links, malformed JSON, duplicate keys, new files, and exclusions. Invalid files were left unchanged.
- After `d2958d1`, the configured local CI launcher passed all 170 bootstrap tests. The bootstrap suite does not check ESLint behavior.
