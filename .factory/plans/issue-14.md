# Issue #14: Writing style knowledge-base entry

## Goal and scope

Add one concise Factory guide based on [Google Technical Writing One](https://developers.google.com/tech-writing/one). Cover short, clear sentences, explicit references, and when lists improve clarity. The issue owner clarified that pronouns are allowed when their referents are unmistakable. Do not rewrite existing text. Limit changes to the new entry, its required index and change-log additions, and this plan.

## Progress

1. **Complete — Add and register the writing style guide.** Added [Writing style](../../knowledge-base/writing-style.md) with one main idea per sentence, unmistakable pronoun references, and a rule for choosing bullets, numbers, or prose. Credited the three course lessons in `sources` and recorded a `verified` event after checking the entry against them and the owner's clarification. Added the index and dated change-log entries without rewriting existing text. This commit includes the guide, both registrations, and this plan.
2. **Pending — Verify the committed change.** Review the entry against the sources, the owner's clarification, and the scoped diff. Check the OKF metadata, relative links, index and change-log additions, and whitespace. Confirm the configured local CI result before marking the task ready.

## Tests and evidence

- **Checkout:** The branch was clean at `69e3110a49c6a41b5f24f63b6fc7c36a96c140a7` (`task.start`). No implementation commits, issue plan, or writing style entry existed.
- **Source review:** The course lessons on [short sentences](https://developers.google.com/tech-writing/one/short-sentences), [ambiguous pronouns](https://developers.google.com/tech-writing/one/words#recognize_ambiguous_pronouns), and [lists](https://developers.google.com/tech-writing/one/lists-and-tables) support the three recommendations. The owner's reply rules out a blanket pronoun ban.
- **Acceptance criterion — Writing style KB entry exists:** Verify by inspecting the new, discoverable OKF entry for all three topics and confirming that its own prose models the guidance. No new automated tests are needed for the documentation.
- **Baseline CI:** Ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/452a7df0c3a6c138-Lfh6YV/task.json` from the control workspace: 142 passed, 0 failed, 0 skipped. The Factory regression suite checks workflow behavior, not article wording. Post-implementation CI remains pending.

## Knowledge-base updates

- Added `knowledge-base/writing-style.md`.
- Registered the guide in `knowledge-base/index.md` and `knowledge-base/log.md` without rewriting existing entries.
