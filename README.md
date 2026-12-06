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

After building both images and installing the locked Python tools, run the standalone smoke checks from the repository root. Use Docker Compose with a local Docker daemon whose published loopback ports are reachable from Behave. A remote Docker daemon is not supported. Set `BRIDGE_IMAGE` and `WORKER_IMAGE` to tags already present on the daemon:

```sh
export BRIDGE_IMAGE=factory-bridge:local WORKER_IMAGE=factory-worker:local
uv run --no-sync behave tests/smoke/features
```

The fixed `factory-smoke` project publishes bridge TCP port `8080` on a Docker-assigned port bound to `127.0.0.1`. Behave connects directly to that port without sending application data. The worker publishes no ports and passes as soon as its logs contain the line `Worker startup complete`. Each service has a 20-second startup deadline. Neither test needs a webhook or a Temporal service.

Behave stops the containers without removing them. After either outcome, keep the same image variables and run these commands to inspect the project, then **bring it down before rerunning**. Do not run overlapping smoke checks on the same daemon.

```sh
cd tests/smoke
docker compose --project-name factory-smoke ps --all
docker compose --project-name factory-smoke logs
docker compose --project-name factory-smoke down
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
