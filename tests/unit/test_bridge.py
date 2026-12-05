"""Unit and property-based examples for the bridge app."""

from typing import Self

import pytest
from factory_bridge import __main__ as bridge
from hypothesis import given
from hypothesis import strategies as st


def test_main_starts_server_with_expected_address_and_handler(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Start the configured server without opening a listening socket."""
    calls: dict[str, object] = {}

    class FakeServer:
        def __init__(self, address: tuple[str, int], handler: type[object]) -> None:
            calls["address"] = address
            calls["handler"] = handler

        def __enter__(self) -> Self:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

        def serve_forever(self) -> None:
            calls["served"] = True

    monkeypatch.setattr(bridge.socketserver, "TCPServer", FakeServer)

    bridge.main()

    assert calls == {
        "address": ("0.0.0.0", 8080),
        "handler": bridge.ConnectionHandler,
        "served": True,
    }


# TODO: Remove this placeholder when a real input-driven bridge property exists.
@given(left=st.integers(), right=st.integers())
def test_integer_addition_placeholder_is_commutative(
    left: int,
    right: int,
) -> None:
    """Placeholder property until bridge behavior accepts meaningful inputs."""
    assert left + right == right + left
