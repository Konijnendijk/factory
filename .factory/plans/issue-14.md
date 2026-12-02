# Issue #14: Writing style knowledge-base entry

## Goal and scope

Add one concise Factory guide based on [Google Technical Writing One](https://developers.google.com/tech-writing/one). Cover short, clear sentences, explicit references, and when lists improve clarity. The issue owner clarified that pronouns are allowed when their referents are unmistakable.

The [triggering Conversation comment on PR #17](https://github.com/Konijnendijk/factory/pull/17#issuecomment-7291137648) asks to cover cohesive paragraphs from the same course in the same entry. Preserve the existing guidance. Limit follow-up edits to the guide, its index description, a dated change-log entry, and this plan.

## Progress

1. **Complete — Add and register the writing style guide.** Commit `d7cfdf8` added [Writing style](../../knowledge-base/writing-style.md), its index and dated change-log entries, and this plan. No existing knowledge-base text was rewritten.
2. **Complete — Verify the original change.** Reviewed the guide against the course and the owner's clarification. Checked the OKF metadata, relative links, and scoped diff. Ran configured local CI and recorded the results in `2d0519f`.
3. **Complete — Add cohesive paragraph guidance.** Added and cited the new section in [Writing style](../../knowledge-base/writing-style.md). Updated the OKF metadata and index description and added a dated change-log bullet.
4. **Documentation verified; CI pending.** Reviewed the guide against its sources and checked the metadata, links, and diff. Run configured local CI after committing the follow-up.

## Tests and evidence

- **Original checkout:** Before issue implementation, the branch was clean at `69e3110a49c6a41b5f24f63b6fc7c36a96c140a7`. No implementation commits, issue plan, or writing style entry existed.
- **Source review:** The course lessons on [short sentences](https://developers.google.com/tech-writing/one/short-sentences), [ambiguous pronouns](https://developers.google.com/tech-writing/one/words#recognize_ambiguous_pronouns), and [lists](https://developers.google.com/tech-writing/one/lists-and-tables) support the three recommendations. The owner's reply rules out a blanket pronoun ban.
- **Acceptance criterion — Writing style KB entry exists:** Manual review confirmed that the index links to a concise guide with one main idea per sentence, an example of replacing an ambiguous pronoun, and a rule for choosing bullets, numbers, or prose. The guide credits all three lessons and allows pronouns with unmistakable referents. The OKF verification timestamp follows the generation timestamp, and the relative links in the guide, index, and change log point to tracked entries.
- **Scope and whitespace:** `git diff --check 69e3110a49c6a41b5f24f63b6fc7c36a96c140a7..d7cfdf8` passed. The committed diff only adds the guide, its index and change-log entries, and the plan.
- **Configured local CI:** At implementation commit `d7cfdf8`, ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/452a7df0c3a6c138-Lfh6YV/task.json` from the control workspace: 142 passed, 0 failed, 0 skipped. The Factory regression suite checks workflow behavior, not article wording. No new automated tests were needed for this documentation change.

### PR #17 feedback

- **Checkout:** The branch was clean at `2d0519ffbd728cb1e4838c2e32f55a5859bc152d` (feedback `task.start`), with no commits since that point. The guide covers the original three topics but does not yet cover cohesive paragraphs. `git diff --check` passed for the original PR range and at the feedback baseline.
- **Source review:** [Google Technical Writing One — Paragraphs](https://developers.google.com/tech-writing/one/paragraphs) covers opening with the central point, focusing on a single topic, balancing paragraph length, and answering what, why, and how.
- **Feedback acceptance criterion — The existing guide teaches paragraph cohesion:** Manual review confirmed that the new section explains topic sentences, one topic per paragraph, flexible length, and what, why, and how. The guide cites the lesson and leaves the original sentence, pronoun, and list guidance intact.
- **Documentation checks:** The index description matches the guide, the change-log bullet appears under `2026-12-02`, and relative links and anchors resolve. The new OKF verification event follows the substantive edit. The diff is limited to the planned files and passes `git diff --check`.
- **Configured local CI baseline:** At `2d0519f`, ran `node bootstrap/local-ci.mjs bootstrap/.factory-local/jobs/89def517a39c54f3-0UDxTU/task.json` from the control workspace: 142 passed, 0 failed, 0 skipped. The suite does not check article wording. No new automated tests are planned for this documentation change; rerun the suite on the follow-up.

## Knowledge-base updates

- `knowledge-base/writing-style.md`: Added the paragraph guidance and its citation. Updated the description and OKF metadata.
- `knowledge-base/index.md`: Updated only the writing style description.
- `knowledge-base/log.md`: Added a dated bullet without rewriting the existing log.
