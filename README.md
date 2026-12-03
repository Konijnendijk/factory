# factory
Self-implementing AI factory

- [Factory configuration](.factory/config.json) and [guidance](.factory/guidance/)
- [Knowledge base](knowledge-base/index.md)

## Develop

Use Python 3.15+ and uv 0.13+. Exact pins: Python 3.15.2 ([`.python-version`](.python-version)) and uv 0.13.12 ([`.uv-version`](.uv-version)).

From the repository root, install the development tools from `uv.lock`:

```sh
uv sync --locked --all-packages
```

### Lint JSON and Markdown

Use Node.js 20.19 or later in the 20.x series, 22.13 or later in the 22.x series, or 24 and later. From the repository root, install the locked lint tools and run ESLint:

```sh
npm ci
npm run lint:docs
```

ESLint checks the working tree, including files in dot directories, unstaged edits, and untracked files that aren't ignored. You don't need to stage files. The check skips paths ignored by the root `.gitignore`, installed dependencies, and local Factory state (`bootstrap/.factory-local/`).

The script runs ESLint once with the recommended JSON and Markdown presets. It supports GitHub Flavored Markdown and YAML front matter, treats warnings as failures, disables inline rule overrides, and doesn't rewrite files.

To verify the lint behavior with disposable fixtures, run `npm run test:lint`. Neither npm script requires Dagger. The [Dagger integration and its source filtering are tracked separately in #31](https://github.com/Konijnendijk/factory/issues/31).

## Run

Follow the [BB workflow bootstrap setup and run instructions](bootstrap/README.md#setup).
