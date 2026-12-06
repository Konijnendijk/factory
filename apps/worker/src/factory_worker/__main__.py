"""Run the worker process without connecting to Temporal."""

import signal
from threading import Event
from types import FrameType
from typing import NoReturn


def _stop(_signum: int, _frame: FrameType | None) -> NoReturn:
    raise SystemExit(0)


def main() -> None:
    """Stay in the foreground until stopped, without polling or networking."""
    signal.signal(signal.SIGINT, _stop)
    signal.signal(signal.SIGTERM, _stop)
    stopped = Event()
    print("Worker startup complete", flush=True)
    stopped.wait()


if __name__ == "__main__":
    main()
