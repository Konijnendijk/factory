# Issue #14: Writing style knowledge-base entry

## Goal and scope

Add one concise Factory guide based on [Google Technical Writing One](https://developers.google.com/tech-writing/one). Cover short, clear sentences, explicit references, and when lists improve clarity. The issue owner clarified that pronouns are allowed when their referents are unmistakable. Do not rewrite existing text. Limit changes to the new entry, its required index and change-log additions, and this plan.

## Progress

1. **Complete — Add and register the writing style guide.** Commit `d7cfdf8` added [Writing style](../../knowledge-base/writing-style.md), its index and dated change-log entries, and this plan. No existing knowledge-base text was rewritten.
2. **Complete — Verify the committed change.** Reviewed the guide against the course and the owner's clarification. Checked the OKF metadata, relative links, and scoped diff. Ran configured local CI. No implementation or CI fixes remain.

## Tests and evidence

- **Checkout:** The branch was clean at `69e3110a49c6a41b5f24f63b6fc7c36a96c140a7` (`task.start`). No implementation commits, issue plan, or writing style entry existed.
- **Source review:** The course lessons on [short sentences](https://developers.google.com/tech-writing/one/short-sentences), [ambiguous pronouns](https://developers.google.com/tech-writing/one/words#recognize_ambiguous_pronouns), and [lists](https://developers.google.com/tech-writing/one/lists-and-tables) support the three recommendations. The owner's reply rules out a blanket pronoun ban.
- **Acceptance criterion — Writing style KB entry exists:** Manual review confirmed that the index links to a concise guide with one main idea per sentence, an example of replacing an ambiguous pronoun, and a rule for choosing bullets, numbers, or prose. The guide credits all three lessons and allows pronouns with unmistakable referents. The OKF verification timestamp follows the generation timestamp, and the relative links in the guide, index, and change log point to tracked entries.
- **Scope and whitespace:** `git diff --check 69e3110a49c6a41b5f24f63b6fc7c36a96c140a7..d7cfdf8` passed. The committed diff only adds the guide, its index and change-log entries, and the plan.
- **Configured local CI:** At implementation commit `d7cfdf8`, ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/452a7df0c3a6c138-Lfh6YV/task.json` from the control workspace: 142 passed, 0 failed, 0 skipped. The Factory regression suite checks workflow behavior, not article wording. No new automated tests were needed for this documentation change.

## Knowledge-base updates

- Added `knowledge-base/writing-style.md`.
- Registered the guide in `knowledge-base/index.md` and `knowledge-base/log.md` without rewriting existing entries.
