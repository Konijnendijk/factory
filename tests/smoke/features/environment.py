"""Keep the stopped project available for inspection after either result."""

import sys

from behave.model import Scenario
from behave.model_core import Status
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


def after_scenario(context: Context, scenario: Scenario) -> None:
    service = getattr(context, "smoke_service", None)
    if scenario.status is Status.passed or not service:
        return
    try:
        status = compose("ps", "--all", service, timeout=5)
    except SmokeError as exc:
        status = f"Could not collect service status: {exc}"
    print(f"\n{service} status before Compose stop:\n{status}", file=sys.stderr)
