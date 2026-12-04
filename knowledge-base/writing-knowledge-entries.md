---
type: Guide
title: Writing knowledge entries
description: How to add and maintain OKF concepts in this bundle.
---

1. Create a Markdown file with a descriptive filename. Begin it with YAML frontmatter that includes a non-empty `type`. Add a `title` and a one-sentence `description` to help readers find it. The frontmatter title serves as the top-level heading; start any body headings at `##`.
2. Document one topic per file. Link to related entries using relative Markdown links and record source material in `sources` when applicable.
3. Set `generated.by` to the author or agent and `generated.at` to the RFC 3339 timestamp of the last substantive edit. Update both after a substantive edit.
4. After checking the entry against its sources, add a `verified` event with `by` identifying the reviewer and `at` recording the RFC 3339 timestamp of the check. Leave `verified` absent until a check occurs. After a substantive edit, only checks at or after `generated.at` count as current.
5. Add the entry and its description to the nearest [index](index.md). Record significant changes in the [change log](log.md) under a `YYYY-MM-DD` heading, newest first.

This guide is itself an example concept. For field definitions and examples, see the [Open Knowledge Format specification](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md).
