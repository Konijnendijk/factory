# Issue #5: Keep Windows bootstrap polling from stealing focus

## Goal and scope

On Windows, Factory watch mode must leave the foreground app focused during an idle poll tick and a workflow dispatch. A Command Prompt window is acceptable if it does not take focus. Manual one-shot runs and scheduled BB ticks are best effort. Keep command behavior, polling, and workflow behavior unchanged; no user-facing documentation changes. See the [owner's focus clarification](https://github.com/Konijnendijk/factory/issues/5#issuecomment-7262919477) and [verification clarification](https://github.com/Konijnendijk/factory/issues/5#issuecomment-7263031647).

## Implementation progress

1. **Implemented in `e77aac3`.** Set `windowsHide: true` on the shared `spawnSync` call in `bootstrap/core.mjs`. This covers direct launches of `gh`, Git, and the Git Bash wrapper for BB, including in one-shot and scheduled ticks. Review of `ac6a6b0..e77aac3` found no other product changes: the executable selection, arguments, environment, I/O, timeout, and error handling are unchanged.
2. **Verified in an interactive Windows session.** Ran `--apply --watch` against a disposable offline fixture inside the task checkout, using unchanged copies of the poller modules and isolated state. The real Git Bash 4.4.23 wrapper invoked a stand-in BB shell launcher and a local `bb-stub.exe` that returned a fake run ID. A local `gh.exe` stub returned canned API data and rejected unexpected commands. Git was not invoked: the synthetic issue took the refinement path. No live poller, GitHub calls, or production workflows were used.

## Remaining steps

None. The Windows watch check covered both required scenarios. One-shot and scheduled ticks use the same command launcher, but were not checked interactively and are best effort.

## Tests and evidence

- **Baseline local CI:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/33a6a8018078db0a-BGPux6/task.json` from the control workspace against `ac6a6b0`; all 8 tests passed. The checkout was clean, with no commits since the task start and no pre-existing plan.
- **Post-change local CI:** Reran the exact configured command from the control workspace at `e77aac3` (Windows, Node v25.4.0), then independently reran it at `f47d36c` during final review: 8 passed, 0 failed in each run. The suite covers routing and workflow behavior, not Windows foreground focus.
- **Windows watch-mode focus:** In the successful run (2026-11-29 UTC, Node v25.4.0), the BB IDE was the foreground app. The idle tick finished at 21:48:54 UTC: the fixture completed its offline reads, advanced the cursor, and still had no jobs. After the stub exposed one synthetic issue, the next tick reached Git Bash (`workflows run` in the shim log) and saved `offline-focus-fixture` as a running job at 21:49:10 UTC. A Win32 foreground event hook and 10 ms foreground sampling recorded the same BB IDE window from before watch startup to after dispatch, with no focus transitions.
- **Retries and limits:** Two preliminary runs had foreground transitions that could not be attributed to the fixture, so they were not counted as passes. Two more exposed fixture-runner problems: polling the state file collided with a Windows rename, and the log assertion did not handle CRLF. The successful rerun waited for the dispatch log before reading state and handled CRLF. This check does not cover the real `gh` or BB executables, Git launches, one-shot runs, or scheduled ticks.

## Knowledge-base updates

None. The change does not alter the documented workflow or setup.
