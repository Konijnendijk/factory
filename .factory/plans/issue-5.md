# Issue #5: Keep Windows bootstrap polling from stealing focus

## Goal and scope

On Windows, Factory watch mode must leave the foreground app focused during an idle poll tick and a workflow dispatch. A Command Prompt window is acceptable if it does not take focus. Manual one-shot runs and scheduled BB ticks are best effort. Keep command behavior, polling, and workflow behavior unchanged; no user-facing documentation changes. See the [owner's focus clarification](https://github.com/Konijnendijk/factory/issues/5#issuecomment-7262919477) and [verification clarification](https://github.com/Konijnendijk/factory/issues/5#issuecomment-7263031647).

## Implementation progress

1. **Implemented.** Set `windowsHide: true` on the shared `spawnSync` call in `bootstrap/core.mjs`. This covers direct launches of `gh`, Git, and the Git Bash wrapper for BB, including in one-shot and scheduled ticks. The executable, arguments, BB wrapper, environment, I/O, timeout, and error handling are unchanged. Configured local CI runs after this change and plan are committed.
2. **Pending.** Verify Windows watch mode with another app in the foreground through an idle tick and a workflow dispatch. Use an isolated checkout-local test setup with stubbed services or launchers as needed; do not run the live poller in the control workspace or perform GitHub writes. Record whether focus stays put in each case. Check one-shot and scheduled modes if practical, and record any limitations. If focus still changes, identify the launcher responsible before expanding the fix.

## Tests and evidence

- **Baseline local CI:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/33a6a8018078db0a-BGPux6/task.json` from the control workspace against `ac6a6b0`; all 8 tests passed. The checkout was clean, with no commits since the task start and no pre-existing plan.
- **Automated regression:** Rerun configured local CI after the implementation. The existing suite covers routing and workflow behavior; it does not check Windows foreground focus.
- **Manual Windows acceptance:** Idle watch tick and workflow dispatch are both pending. Keep the foreground app focused through each action; a transient console is not a failure unless it takes focus. A shared spawn option does not by itself prove that a descendant process cannot open a focus-stealing window.

## Knowledge-base updates

None. The change does not alter the documented workflow or setup.
