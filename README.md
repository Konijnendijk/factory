# factory
Self-implementing AI factory

- [Factory configuration](.factory/config.json) and [guidance](.factory/guidance/)
- [Knowledge base](knowledge-base/index.md)

## Develop

From the repository root, run the locked checks, unit tests, and both app builds with:

```sh
dagger call verify
```

Install the [Dagger v1.0.0-beta.31 CLI](https://docs.dagger.io/getting-started/install/). Download the archive for your platform from the [versioned distribution](https://dl.dagger.io/dagger/releases/1.0.0-beta.31/checksums.txt) and verify its SHA-256 against the published list. On Windows, use the [Linux amd64 archive](https://dl.dagger.io/dagger/releases/1.0.0-beta.31/dagger_v1.0.0-beta.31_linux_amd64.tar.gz) from WSL 2 with Docker Desktop integration enabled for that distro.

Run `dagger version` to confirm the CLI version, and make sure Docker is running with a Linux amd64 engine. The CLI starts the matching Dagger engine; `verify` rejects a different Dagger release. The [workspace manifest](dagger.toml) selects the main module for root invocation without `-m`. Run only from trusted checkouts; a first run needs network access to fetch images and locked packages.

After changing the Dagger module, run `dagger generate -y` from the root with the pinned CLI. Commit any changes to the generated Python SDK and client, the module's [`uv.lock`](ci/dagger/uv.lock), and the workspace [`dagger.lock`](dagger.lock).

The command needs no host Python, Node.js, or Dagger SDK. The check containers use Python 3.15.2, uv 0.13.12, and Node.js 24.16.0, with digest pins in the [Dagger module](ci/dagger/src/factory_ci/main.py), the app Dockerfiles, and the [Hadolint Dockerfile](ci/hadolint/Dockerfile). Dagger applies `.gitignore` and excludes Git metadata, Factory local state, Dagger's generated SDK and client, and dependency and cache directories before uploading the pipeline source. Checks run before either app build. Dagger creates both image archives without publishing them or writing them into the checkout. The command does not yet run the Compose smoke suite or replace Factory's configured check.

Use Python 3.15+ and uv 0.13+. Exact pins: Python 3.15.2 ([`.python-version`](.python-version)) and uv 0.13.12 ([`.uv-version`](.uv-version)).

From the repository root, install the development tools from `uv.lock`:

```sh
uv sync --locked --all-packages
```

To lint JSON and Markdown, use Node.js 20.19+ (20.x), 22.13+ (22.x), or 24+. Run from the repository root:

```sh
npm ci
npm run lint:docs
```

No staging is required: ESLint checks the working tree, including unstaged edits and untracked files, and skips ignored paths.

To build either image, run its command from the repository root with a Linux container engine:

```sh
docker build -f apps/bridge/Dockerfile -t factory-bridge:local .
docker build -f apps/worker/Dockerfile -t factory-worker:local .
```

## Run

Follow the [BB workflow bootstrap setup and run instructions](bootstrap/README.md#setup).

After [building the bridge image](#develop), start the bridge:

```sh
docker run --detach --name factory-bridge --restart=no factory-bridge:local
```

After [building the worker image](#develop), start the worker:

```sh
docker run --detach --name factory-worker --network none --restart=no factory-worker:local
```
