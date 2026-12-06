"""Unit and property-based examples for the worker app."""

import signal
from collections.abc import Callable
from types import FrameType

import pytest
from factory_worker import __main__ as worker
from hypothesis import given
from hypothesis import strategies as st


def test_main_registers_stop_signals_and_waits(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Register stop signals and announce readiness before waiting."""
    registrations: list[tuple[signal.Signals, Callable[..., object]]] = []
    calls: list[str] = []

    def fake_signal(
        signum: signal.Signals,
        handler: Callable[[int, FrameType | None], object],
    ) -> None:
        registrations.append((signum, handler))

    class FakeEvent:
        def wait(self) -> None:
            assert len(registrations) == 2
            assert capsys.readouterr().out == "Worker startup complete\n"
            calls.append("wait")

    monkeypatch.setattr(worker.signal, "signal", fake_signal)
    monkeypatch.setattr(worker, "Event", FakeEvent)

    worker.main()

    assert registrations == [
        (signal.SIGINT, worker._stop),
        (signal.SIGTERM, worker._stop),
    ]
    assert calls == ["wait"]


@given(signum=st.sampled_from([signal.SIGINT, signal.SIGTERM]))
def test_stop_handler_exits_cleanly_for_supported_signal(
    signum: signal.Signals,
) -> None:
    """The stop handler exits with success for either supported signal."""
    with pytest.raises(SystemExit) as exc_info:
        worker._stop(signum, None)

    assert exc_info.value.code == 0
