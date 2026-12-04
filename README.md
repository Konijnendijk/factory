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

To build the TCP-only bridge image, run this command from the repository root with a Linux container engine:

```sh
docker build -f apps/bridge/Dockerfile -t factory-bridge:local .
```

## Run

Follow the [BB workflow bootstrap setup and run instructions](bootstrap/README.md#setup).

After [building the bridge image](#develop), start it on a Docker network and probe port `8080` from a second container. The bridge accepts and closes the TCP connection without a request or response. No host port publication, credentials, or Temporal service is required.

```sh
docker network create factory-bridge-smoke
docker run --detach --name factory-bridge --network factory-bridge-smoke factory-bridge:local
docker run --rm --network factory-bridge-smoke --entrypoint /opt/bridge/bin/python factory-bridge:local -c "import socket; socket.create_connection(('factory-bridge', 8080), timeout=5).close()"
docker rm --force factory-bridge
docker network rm factory-bridge-smoke
```
