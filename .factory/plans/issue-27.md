# Issue #27: Lint JSON and Markdown with ESLint

## Goal and scope

Implement [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting) as revised by #42: one ESLint invocation over the filtered working tree, including dot directories, unstaged edits, and non-ignored untracked files. Dagger source filtering and integration belong to #31. The Factory check is unchanged.

## Implementation

- Merged current `main` into PR #39 without rewriting the existing review branch. Replaced the earlier Git-index selector and Python lint helper with `npm run lint:docs`, which passes two quoted globs to the installed ESLint.
- Applied both recommended presets, with GitHub Flavored Markdown and YAML front matter. The only rule adjustments accommodate the generated npm lockfile's root key and OKF metadata titles; duplicate-key and real multiple-heading checks remain enabled.
- Read the root `.gitignore` and explicitly excluded Factory state and dependency directories. Updated the knowledge-base guide, index, and change log to describe the working-tree scope.

## Verification

- The locked npm install and `npm run lint:docs` passed on the updated checkout. `npm run test:lint` passed all seven tests: the fixtures run the actual npm lint command and cover dot directories, front matter, GFM links, malformed JSON, duplicate keys, untracked files, and exclusions. Invalid files were left unchanged.
- All 170 configured bootstrap tests passed. The bootstrap suite is separate and does not check ESLint behavior.
