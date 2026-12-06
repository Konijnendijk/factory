"""Run the TCP-only bridge listener."""

import socketserver


class ConnectionHandler(socketserver.BaseRequestHandler):
    """Accept and immediately close each connection without application I/O."""

    def handle(self) -> None:
        """Leave the accepted socket untouched; the server closes it afterward."""


def main() -> None:
    """Listen on all interfaces at TCP port 8080."""
    with socketserver.TCPServer(("0.0.0.0", 8080), ConnectionHandler) as server:
        print("Bridge startup complete", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
