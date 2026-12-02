# Issue #19: Use GPT-6 Luna for bootstrap task implementation

## Goal and scope

Use BB provider `pi`, model `openai-codex/gpt-6-luna`, and `high` reasoning for the `Implement and test` worker on `task` issues. The [owner's clarification](https://github.com/Konijnendijk/factory/issues/19#issuecomment-7357486717) includes untyped issues, confirms inheritance for other workers, and agrees to an offline routing test. Spec issues, other explicitly typed issues, PR feedback, refinement, and spec-to-issues must keep inheriting the origin thread's settings. Every `Plan and reassess` worker must also keep inheriting. This is a bootstrap-only change.

## Progress and remaining steps

- **Implemented:** The poller resolves the issue type once, using the existing precedence: GitHub issue type, `type:<name>` label, then configured label. Issue implementation opts in for `task` (case-insensitive) or an untyped issue. Explicit types can fall back to the default guide without opting in.
- **Implemented:** The implementation workflow accepts an optional `useTaskModel` argument. Only the opted-in `Implement and test` call sets the provider, model, and reasoning. Planning and all other entry points continue to inherit settings.
- **Remaining:** Run configured local CI after committing, then reassess readiness.

## Tests and evidence

- **Offline component — poller dispatch:** Fake effects capture the workflow arguments and selected guide. Tests cover each task type source, conflicting type sources, untyped issues, and explicit spec, unknown, and default types. PR feedback and spec-to-issues preparation also omit the opt-in.
- **Offline component — workflow script:** Stubbed workers verify the exact Luna override on opted-in implementation steps. They verify that planning, reassessment, implementation without opt-in, PR feedback, refinement, and spec-to-issues receive no model options.
- **Pre-commit evidence:** `node --test bootstrap/factory.test.mjs` passed all 170 tests. `node bootstrap/factory.mjs --validate` validated all four BB workflows without starting a run.
- **Baseline:** The `factory/issue-19` checkout was clean at `b38f20f632c610fc8f861e95435f51d986313240`, with no commits or diff since `task.start` and no existing issue plan. The poller currently resolves a type only for guide selection and dispatches with `task` and `maxSteps`. Both worker calls omit model settings. Configured local CI (`node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/4c673e2bc8bd31fc-qlxuLe/task.json`, run from the control workspace) passed 160 tests, with 0 failures and 0 skips. The baseline does not verify the new routing.

## Knowledge-base updates

None. The change selects a bootstrap worker model and does not change the Factory implementation flow.
