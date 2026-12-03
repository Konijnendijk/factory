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

To build the worker image, run this command from the repository root with a Linux container engine:

```sh
docker build -f apps/worker/Dockerfile -t factory-worker:local .
```

## Run

Follow the [BB workflow bootstrap setup and run instructions](bootstrap/README.md#setup).

After [building the worker image](#develop), start the container and inspect its status. The worker stays in the foreground inside the container without Temporal or credentials.

```sh
docker run --detach --name factory-worker --network none --restart=no factory-worker:local
docker inspect --format '{{.State.Running}} {{.RestartCount}}' factory-worker
```

Wait a few seconds and run `docker inspect` again. Both inspections should print `true 0`. Then stop and remove the container:

```sh
docker stop factory-worker
docker rm factory-worker
```
