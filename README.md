# factory
Self-implementing AI factory

- [BB workflow bootstrap](bootstrap/README.md)
- [Factory configuration](.factory/config.json) and [guidance](.factory/guidance/)
- [Knowledge base](knowledge-base/index.md)

## Python workspace

The root `pyproject.toml` is the current root-only uv workspace. The supported versions are Python 3.15 and later (`requires-python`); the exact reproducible Python pin is in [`.python-version`](.python-version) (3.15.2). uv 0.13 and later is supported (`required-version`); the exact uv pin is in [`.uv-version`](.uv-version) (0.13.12). Keep these pin files available for future image builds and CI configuration.

Install and verify the default development tools from the repository root with the committed lock:

```sh
uv sync --locked --all-packages
```

This installs the default `dev` group (Ruff, mypy, Import Linter, pytest, Hypothesis, and Behave). It fails if `uv.lock` is absent or out of date. The Dagger SDK is isolated in the non-default `ci` group; install only that group in a clean environment with:

```sh
uv sync --locked --only-group ci
```

Do not update or generate the lock as part of these install commands. Change `pyproject.toml` intentionally and regenerate `uv.lock` with the pinned uv release when dependencies change.
