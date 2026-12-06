"""Check startup without sending application data or starting Temporal."""

import time
from pathlib import PurePosixPath

from behave import then
from behave.runner import Context
from smoke_support import (
    STARTUP_TIMEOUT,
    SmokeError,
    compose,
    process,
    remaining,
    start,
)

WORKER_WINDOW = 3.0
POLL_INTERVAL = 0.25


@then("the bridge accepts a TCP connection before its startup deadline")
def bridge_accepts_tcp(context: Context) -> None:
    service = context.smoke_service = "bridge"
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


@then(
    "the worker's foreground Python process stays running through the observation window"
)
def worker_stays_running(context: Context) -> None:
    service = context.smoke_service = "worker"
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
    observed_until = time.monotonic() + WORKER_WINDOW
    while True:
        wait = max(0.0, observed_until - time.monotonic())
        time.sleep(min(POLL_INTERVAL, wait, remaining(deadline, service)))
        if process(service, deadline) != initial:
            msg = "worker process changed during the observation window"
            raise SmokeError(msg)
        if wait == 0:
            break
