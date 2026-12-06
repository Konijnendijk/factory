"""Check startup without sending application data or starting Temporal."""

import time
from pathlib import PurePosixPath

from behave import then
from behave.runner import Context
from smoke_support import (
    STARTUP_TIMEOUT,
    SmokeError,
    compose,
    docker,
    process,
    remaining,
    start,
)

WORKER_READY = "Worker startup complete"
POLL_INTERVAL = 0.25


@then("the bridge accepts a TCP connection before its startup deadline")
def bridge_accepts_tcp(_context: Context) -> None:
    service = "bridge"
    deadline = time.monotonic() + STARTUP_TIMEOUT
    initial = start(service, deadline)
    # Let the probe report its own deadline before the outer Docker CLI timeout.
    probe_seconds = max(0.0, remaining(deadline, service) - 1.0)
    compose(
        "run",
        "--rm",
        "--no-deps",
        "--pull",
        "never",
        "-T",
        "-e",
        f"PROBE_TIMEOUT={probe_seconds}",
        "probe",
        timeout=remaining(deadline, service),
    )
    if process(service, deadline) != initial:
        msg = "bridge process changed during the TCP probe"
        raise SmokeError(msg)


@then("the worker completes startup and is running in the foreground")
def worker_completes_startup(_context: Context) -> None:
    service = "worker"
    deadline = time.monotonic() + STARTUP_TIMEOUT
    initial = start(service, deadline)
    if PurePosixPath(initial.executable).name != "python" or initial.arguments != (
        "-m",
        "factory_worker",
    ):
        msg = (
            "worker container is not running python -m factory_worker in the foreground"
        )
        raise SmokeError(msg)
    while True:
        output = docker("logs", initial.container, timeout=remaining(deadline, service))
        if process(service, deadline) != initial:
            msg = "worker process changed during startup"
            raise SmokeError(msg)
        if WORKER_READY in output.splitlines():
            return
        time.sleep(min(POLL_INTERVAL, remaining(deadline, service)))
