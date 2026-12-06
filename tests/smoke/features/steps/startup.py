"""Check startup without sending application data or starting Temporal."""

import re
import socket
import time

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

BRIDGE_PORT = 8080
WORKER_READY = "Worker startup complete"
POLL_INTERVAL = 0.25


def bridge_address(deadline: float) -> tuple[str, int]:
    mapping = compose(
        "port", "bridge", str(BRIDGE_PORT), timeout=remaining(deadline, "bridge")
    )
    match = re.fullmatch(r"127\.0\.0\.1:([0-9]{1,5})", mapping)
    if match is None or not 1 <= (port := int(match[1])) <= 65535:
        msg = f"Expected a loopback port for the bridge, got {mapping!r}"
        raise SmokeError(msg)
    return "127.0.0.1", port


def bridge_is_listening(container: str, timeout: float) -> bool:
    # Docker's port forwarder can accept connections without a backend listener.
    # Check the Linux container's IPv4 socket table for 0.0.0.0:8080 in LISTEN.
    sockets = docker("exec", container, "cat", "/proc/net/tcp", timeout=timeout)
    address = f"00000000:{BRIDGE_PORT:04X}"
    return any(
        fields[1:2] == [address] and fields[3:4] == ["0A"]
        for fields in (line.split() for line in sockets.splitlines())
    )


@then("the bridge accepts a TCP connection before its startup deadline")
def bridge_accepts_tcp(_context: Context) -> None:
    service = "bridge"
    deadline = time.monotonic() + STARTUP_TIMEOUT
    start(service, deadline)
    initial = process(service, deadline)
    address = bridge_address(deadline)
    while True:
        if bridge_is_listening(initial.container, remaining(deadline, service)):
            try:
                socket.create_connection(
                    address, timeout=min(0.5, remaining(deadline, service))
                ).close()
            except OSError:
                pass
            else:
                break
        time.sleep(min(POLL_INTERVAL, remaining(deadline, service)))
    if process(service, deadline) != initial:
        msg = "bridge process changed during the TCP probe"
        raise SmokeError(msg)


@then("the worker logs startup completion before its startup deadline")
def worker_completes_startup(_context: Context) -> None:
    service = "worker"
    deadline = time.monotonic() + STARTUP_TIMEOUT
    start(service, deadline)
    while True:
        output = compose(
            "logs",
            "--no-color",
            "--no-log-prefix",
            service,
            timeout=remaining(deadline, service),
        )
        seconds = remaining(deadline, service)
        if WORKER_READY in output.splitlines():
            return
        time.sleep(min(POLL_INTERVAL, seconds))
