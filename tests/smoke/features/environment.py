"""Keep the stopped project available for inspection after either result."""

from behave.runner import Context
from smoke_support import PROJECT, SmokeError, compose


def _stop() -> None:
    compose("stop", "--timeout", "5", timeout=12)


def before_all(context: Context) -> None:
    context.config.setup_logging()
    if compose("ps", "--all", "--quiet", timeout=5):
        msg = f"Compose project {PROJECT} is not clean. Inspect it and run docker compose down."
        raise SmokeError(msg)
    context.add_cleanup(_stop)
