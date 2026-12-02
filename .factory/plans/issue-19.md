# Issue #19: Use GPT-6 Luna for bootstrap task implementation

## Goal and scope

Use BB provider `pi`, model `openai-codex/gpt-6-luna`, and `high` reasoning for the `Implement and test` worker on `task` issues. The [owner's clarification](https://github.com/Konijnendijk/factory/issues/19#issuecomment-7357486717) includes untyped issues, confirms inheritance for other workers, and agrees to an offline routing test. Spec issues, other explicitly typed issues, PR feedback, refinement, and spec-to-issues must keep inheriting the origin thread's settings. Every `Plan and reassess` worker must also keep inheriting. This is a bootstrap-only change.

## Progress and remaining steps

- **Implemented:** The poller resolves the issue type once, using the existing precedence: GitHub issue type, `type:<name>` label, then configured label. Issue implementation opts in for `task` (case-insensitive) or an untyped issue. Explicit types can fall back to the default guide without opting in.
- **Implemented:** The implementation workflow accepts an optional `useTaskModel` argument. Only the opted-in `Implement and test` call sets the provider, model, and reasoning. Planning and all other entry points continue to inherit settings.
- **Remaining:** None. Reviewed implementation commit `2eb0e23` against the acceptance criteria and confirmed it preserves guide routing and model inheritance outside the intended worker.

## Tests and evidence

- **Offline component — poller dispatch:** Fake effects capture the workflow arguments and selected guide. Tests cover each task type source, conflicting type sources, untyped issues, and explicit spec, unknown, and default types. PR feedback and spec-to-issues preparation also omit the opt-in.
- **Offline component — workflow script:** Stubbed workers verify the exact Luna override on opted-in implementation steps. They verify that planning, reassessment, implementation without opt-in, PR feedback, refinement, and spec-to-issues receive no model options.
- **Final local CI:** Re-ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/4c673e2bc8bd31fc-qlxuLe/task.json` from the control workspace against implementation commit `2eb0e23`. All 170 tests passed, with 0 failures and 0 skips.
- **Workflow validation:** `node bootstrap/factory.mjs --validate` validated all four BB workflows from the task checkout without starting a live run. `git diff --check` reported no whitespace errors.
- **Baseline:** Configured local CI passed 160 tests at `b38f20f632c610fc8f861e95435f51d986313240`, before the override and its routing tests were added.

## Knowledge-base updates

None. The change selects a bootstrap worker model and does not change the Factory implementation flow.
