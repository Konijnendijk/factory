# Issue #27: Lint JSON and Markdown with ESLint

## Goal and scope

Implement [R8 and AC7](../../specs/python-app-skeletons.md#r8-json-and-markdown-linting) as revised by #42: one ESLint invocation over the filtered working tree, including dot directories, unstaged edits, and non-ignored untracked files. Dagger source filtering and integration belong to #31. The Factory check is unchanged.

[PR #39 review feedback](https://github.com/Konijnendijk/factory/pull/39#pullrequestreview-6177384373) asks for `json/recommended`, `markdown/recommended`, and `markdown/gfm` without custom rules. Keep YAML front matter, check-only behavior, and the R8/AC7 working-tree scope.

## Implementation

- Merged current `main` into PR #39 without rewriting the existing review branch. Replaced the earlier Git-index selector and Python lint helper with `npm run lint:docs`, which passes two quoted globs to the installed ESLint.
- Applied both recommended presets, with GitHub Flavored Markdown and YAML front matter. The temporary compatibility rule overrides were removed after updating the inputs.
- Read the root `.gitignore` and explicitly excluded Factory state and dependency directories.

## Completed PR #39 feedback: Move the lint instructions into the README

- Moved the lint instructions under `## Develop` in the root README, after Python setup. The section gives the locked ESLint tools' Node.js requirement, the root-level commands, the working-tree scope and exclusions, and the optional fixture command. It points to #31 for Dagger integration.
- Removed the standalone knowledge-base guide, its index and change log entries, and the resulting empty date heading. No new knowledge-base entry was needed. The ESLint config, fixture tests, scripts, lockfile, and Factory configuration were unchanged.

## Completed PR #39 feedback: Remove the dedicated ESLint fixture suite

- Removed the fixture file, its npm script, and its invocation from the README. Kept the locked install and lint instructions and the #31 link.
- Left `lint:docs`, the ESLint config, locked dependencies, and Factory checks unchanged. No replacement suite or knowledge-base changes were needed. Dagger integration and source filtering remain in #31.

## Verification evidence

- Checked the README commands against `package.json`, the Node.js versions against `package-lock.json`, and the documented scope against `eslint.config.mjs`. No tracked references to the deleted guide remained. `git diff --check` passed.
- During implementation, `npm ci` passed on Node.js 25.4.0 with npm 11.7.0. The install reported three low-severity advisories; dependencies were not changed in this documentation step.
- After `d2958d1`, `npm run lint:docs` passed on the checkout. `npm run test:lint` passed all seven fixture cases, covering dot directories, front matter, GFM links, malformed JSON, duplicate keys, new files, and exclusions. Invalid files were left unchanged.
- After `d2958d1`, the configured local CI launcher passed all 170 bootstrap tests. The bootstrap suite does not check ESLint behavior.
- After removing the fixture suite, `npm ci` and `npm run lint:docs` passed on Node.js 25.4.0 with npm 11.7.0. The install still reported three low-severity advisories. Neither the README nor the npm scripts refer to the suite.
- The R8/AC7 static check passed with valid dot-directory JSON and Markdown using GFM and YAML front matter. Each unstaged edit (malformed JSON in a tracked dot directory, duplicate JSON keys, and an empty Markdown link) exited with status 1 and the expected diagnostic. A malformed non-ignored untracked JSON file also failed. All failing inputs were byte-for-byte unchanged.
- The lint command exited with status 0 for malformed JSON under Git-ignored `dist/`, `.cache/`, `node_modules/`, and `bootstrap/.factory-local/`. All temporary inputs were removed or restored, and lint passed again.
- On `b180208`, `npm run lint:docs` passed on the working tree and the configured local CI launcher passed all 170 bootstrap tests. `git diff --check` passed for the feedback changes. The fixture file is absent, and no tracked scripts or developer docs reference it. The ESLint config, lockfile, and Factory check configuration match the start of this feedback run.

## Completed PR #39 feedback: Use the recommended presets without custom rules

- Removed both rule overrides. Keep the generated npm lockfile subject to the same rules as every other JSON file. Configure npm to generate the v1 lock format, which does not use an empty key to identify the root package. The regenerated lock and a clean `npm ci` retained all 151 package paths, versions, URLs, and integrity hashes.
- Keep the seven OKF frontmatter titles and remove their duplicate body H1s. Update links to point to the titled entries and document the convention in the OKF authoring guide.
- `npm ci`, repository lint, and all 170 bootstrap tests passed with both overrides removed. Disposable fixtures confirmed detection of malformed JSON, duplicate and empty keys, empty links, and duplicate H1s without rewriting any input. The fixtures were not added to the repository.

## Completed PR #39 feedback: Shorten the README lint instructions

- Folded the lint instructions directly into `## Develop` for [review 6194358639](https://github.com/Konijnendijk/factory/pull/39#discussion_r4803971220). Kept the supported Node.js versions and both root-level npm commands. Explained why staging is unnecessary and left Python setup and `## Run` intact.
- Verified the commands against `package.json`, the working-tree scope against `eslint.config.mjs`, and the Node.js versions against the installed ESLint package metadata.
- `npm ci` and `npm run lint:docs` passed on Node.js 25.4.0 with npm 11.7.0. npm reported three low-severity advisories; no dependencies changed. `git diff --check` passed.
- Commit `5e144b5` addressed the selected review. The diff from the feedback start changed only the README and this plan. The final review reran the configured local CI launcher on `5e144b5`: all 170 bootstrap tests passed. The bootstrap suite does not run docs lint. No test suite or knowledge-base changes were needed.

## Remaining work

No work remains for review 6194358639. Lint behavior and Factory's configured checks are unchanged. Dagger integration and source filtering remain in #31.
