"""Bounded Docker operations on the daemon selected by the caller."""

import json
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

SMOKE_DIR = Path(__file__).resolve().parents[1]
PROJECT = "factory-smoke"
STARTUP_TIMEOUT = 20.0


class SmokeError(RuntimeError):
    """The selected Compose stack did not meet the smoke check requirements."""


def docker(*args: str, timeout: float) -> str:
    try:
        result = subprocess.run(
            ["docker", *args],
            cwd=SMOKE_DIR,
            capture_output=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        msg = f"docker {' '.join(args)} timed out after {timeout:.1f}s"
        raise SmokeError(msg) from exc
    except OSError as exc:
        msg = f"Could not run Docker: {exc}"
        raise SmokeError(msg) from exc
    if result.returncode:
        detail = (result.stderr or result.stdout).strip()
        msg = f"docker {' '.join(args)} exited {result.returncode}: {detail}"
        raise SmokeError(msg)
    return result.stdout.strip()


def compose(*args: str, timeout: float) -> str:
    return docker("compose", "--project-name", PROJECT, *args, timeout=timeout)


def remaining(deadline: float, service: str) -> float:
    seconds = deadline - time.monotonic()
    if seconds <= 0:
        msg = f"{service} did not become ready within {STARTUP_TIMEOUT:g}s"
        raise SmokeError(msg)
    return seconds


@dataclass(frozen=True)
class Process:
    container: str
    pid: int
    started_at: str
    executable: str
    arguments: tuple[str, ...]


def process(service: str, deadline: float) -> Process:
    ids = compose(
        "ps", "--all", "--quiet", service, timeout=remaining(deadline, service)
    ).splitlines()
    if len(ids) != 1:
        msg = f"Expected one {service} container, found {len(ids)}"
        raise SmokeError(msg)
    container = json.loads(
        docker(
            "inspect",
            "--type",
            "container",
            ids[0],
            timeout=remaining(deadline, service),
        )
    )[0]
    state = container["State"]
    if not state["Running"] or state["Pid"] <= 0 or container["RestartCount"]:
        msg = (
            f"{service} exited or restarted: status={state['Status']}, "
            f"exit={state['ExitCode']}, restarts={container['RestartCount']}"
        )
        raise SmokeError(msg)
    return Process(
        ids[0],
        state["Pid"],
        state["StartedAt"],
        container["Path"],
        tuple(container["Args"]),
    )


def start(service: str, deadline: float) -> Process:
    compose(
        "up",
        "--detach",
        "--no-build",
        "--pull",
        "never",
        service,
        timeout=remaining(deadline, service),
    )
    return process(service, deadline)
