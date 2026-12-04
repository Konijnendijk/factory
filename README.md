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

### Optional: Smoke-test the bridge

After starting the bridge, connect it to a Docker network and probe TCP port `8080` from a second container. The bridge accepts and closes the connection without exchanging data. No host port publication, credentials, or Temporal service is required.

```sh
docker network create --internal factory-bridge-smoke
docker network connect factory-bridge-smoke factory-bridge
docker run --rm --network factory-bridge-smoke --entrypoint /opt/bridge/bin/python factory-bridge:local -c "import socket; socket.create_connection(('factory-bridge', 8080), timeout=5).close()"
```

When you're done, remove the bridge container and the smoke-test network:

```sh
docker rm --force factory-bridge
docker network rm factory-bridge-smoke
```
