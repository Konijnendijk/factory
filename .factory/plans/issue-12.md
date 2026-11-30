# Issue #12: Improve Factory guidance and templates

## Goal and scope

Make the refinement questions, PR description, and specification templates more useful to their authors and reviewers. Change only the three Markdown templates and this plan. Keep Factory code, configuration, and workflow behavior unchanged.

## Implementation steps

1. **Complete — Update the three Markdown templates.** In [refinement questions](../guidance/questions.md), ask authors to use Google Technical Writing style and suggest an answer or way forward for each numbered question, while keeping the existing context and rationale prompts. In the [PR template](../../.github/pull_request_template.md), ask for a summary of how the changes are organized and fit into the codebase instead of repeating issue goals. Explain how the implementation meets the acceptance criteria instead of restating them. In Verification, explain why the tests establish intended behavior, which edge cases they cover, and how they map to acceptance criteria; retain the test-pyramid guidance. In the [spec template](../templates/spec.md), make High Level Design the place to describe each proposed component and why it is needed, with architectural diagrams or algorithm pseudocode where useful. Keep the design one level above individual issues, with enough detail that it can be broken into issues naturally. Preserve existing headings and keep author instructions in comments.
2. **Complete — Verify the implementation.** Reviewed commit `db0b8f1` against all six issue requests, confirmed that only the three templates and this plan changed, and reran configured local CI.

No implementation or verification steps remain.

## Tests and evidence

- **Baseline:** The checkout was clean at `6fa05b0b5dd6418a823adc4c18983ea48d6aa9ea` with no commits since `task.start` and no existing issue plan. The questions template has neither the style instruction nor a per-question suggestion. The PR template mentions structure and how criteria are met, but does not tell authors to avoid restating the issue or explain what the tests prove. The spec prompts for components and architecture without specifying the expected detail or how the design should map to issues.
- **Baseline CI:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/e7fc24eb53b4e6e0-p4cLPR/task.json` from the control workspace: 47 passed, 0 failed, 0 skipped.
- **Step 1 diff review:** The three templates keep their existing headings and place the instructions in Markdown comments. The diff covers all six issue requests:
  1. Refinement questions: use Google Technical Writing style.
  2. Refinement questions: suggest an answer or concrete next action for every numbered question, retaining the context and rationale prompts.
  3. PR Summary: explain how changes are organized and fit into the codebase instead of repeating the issue's goals.
  4. PR Acceptance Criteria: identify which part of the change meets each criterion and explain how.
  5. PR Verification: explain what the results demonstrate, identify the tested edge cases and test-pyramid levels, and map each case to the criteria it verifies.
  6. Spec High Level Design: describe each component and why it is needed, use diagrams or pseudocode where useful, and give enough detail to derive implementation issues.
- **Scope and whitespace:** The diff from `task.start` to `db0b8f1` changes only the three Markdown templates and this plan. `git diff --check` found no whitespace errors.
- **Post-implementation CI:** Independently reran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/e7fc24eb53b4e6e0-p4cLPR/task.json` from the control workspace after step 1 was committed. The configured Factory regression suite passed: 47 passed, 0 failed, 0 skipped. The suite checks workflow behavior, not template wording; the manual review above verifies the wording.

## Knowledge-base updates

None. The requested guidance belongs in the three templates.
