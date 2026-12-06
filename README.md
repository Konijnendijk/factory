# factory
Self-implementing AI factory

- [Factory configuration](.factory/config.json) and [guidance](.factory/guidance/)
- [Knowledge base](knowledge-base/index.md)

## Develop

From the repository root, run the locked checks, unit tests, and both app builds with:

```sh
dagger call verify
```

Install the [Dagger v1.0.0-beta.31 CLI](https://docs.dagger.io/getting-started/install/). Select the archive for your platform and verify its SHA-256 against the [published beta.31 checksums](https://dl.dagger.io/dagger/releases/1.0.0-beta.31/checksums.txt). On Windows, install the [Linux amd64 archive](https://dl.dagger.io/dagger/releases/1.0.0-beta.31/dagger_v1.0.0-beta.31_linux_amd64.tar.gz) in WSL 2 and enable Docker Desktop integration for that distro.

Run `dagger version` to confirm the CLI version, and make sure Docker is running with a Linux amd64 engine. By default, the CLI starts the matching Dagger engine. Dagger uses `engineVersion` in the [module manifest](ci/dagger/dagger-module.toml) to check compatibility when loading the module.

The [workspace manifest](dagger.toml) selects the main module for root invocation without `-m`. Run only from trusted checkouts; a first run needs network access to fetch images and locked packages.

After changing the Dagger module, run `dagger generate -y` from the root with the pinned CLI. Commit any changes to the generated Python SDK and client, the module's [`uv.lock`](ci/dagger/uv.lock), and the workspace [`dagger.lock`](dagger.lock).

The command needs no host Python, Node.js, or Dagger SDK. The [bridge Dockerfile](apps/bridge/Dockerfile) pins Python 3.15.2 and uv 0.13.12 by digest. Its `python-tools` stage supplies both the bridge build and Dagger's Python checks. The [Dagger module](ci/dagger/src/factory_ci/main.py) pins Node.js 24.16.0, and the [Hadolint Dockerfile](ci/hadolint/Dockerfile) pins Hadolint.

Dagger filters the working tree before importing it into the engine. Unstaged edits and non-ignored untracked files are in scope. Dagger applies `.gitignore` rules and excludes Git metadata, Factory local state, Dagger's generated SDK and client, and dependency and cache directories. Each app build then applies its own Dockerfile-specific allowlist to the filtered snapshot.

If the checkout is on a Windows drive, release any exclusive file locks before running `verify`. Dagger can import an exclusively locked file as empty.

All checks must pass before Dagger builds either app. Dagger creates both Linux amd64 image archives without publishing them or writing them into the checkout. The command does not yet run the Compose smoke suite or replace Factory's configured check.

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

Both Dagger and standalone Docker builds use the [bridge allowlist](apps/bridge/Dockerfile.dockerignore) or the [worker allowlist](apps/worker/Dockerfile.dockerignore) for the corresponding Dockerfile. Each allowlist admits the root and app Python manifests, the Python and uv version files, the shared `uv.lock`, and only that app's source tree. These allowlists limit the individual build contexts; they do not replace Dagger's pre-import filter for the checks.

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
