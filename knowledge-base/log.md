# Knowledge base change log

## 2026-12-03

- Added [guidance on linting tracked JSON and Markdown](linting-json-and-markdown.md), including why Git selects paths while ESLint reads working-tree bytes and how to run the standalone checks.

## 2026-12-02

- The [implementation diagram](flows/implementation.md#implementation) shows how Factory blocks pickup on open same-repository dependencies and rechecks eligibility when they close.

## 2026-11-30

- Added the [writing style guide](writing-style.md) for clear sentences, cohesive paragraphs, explicit references, and choosing between lists and prose.
- The [PR feedback diagram](flows/pr-comments.md#pull-request-comments) includes reviews as well as comments.
- The [refinement diagram](flows/refinement.md#refinement) shows that Factory does not refine an issue again after a matching PR opens, even if the PR later closes or merges.

## 2026-11-29

- Initialized the OKF bundle and added the [authoring guide](writing-knowledge-entries.md).
- Documented the [refinement, implementation, and pull request comments workflows](flows/index.md).
- Added the bot mention and status updates to [pull request comments](flows/pr-comments.md) and documented [spec to issues](flows/spec-to-issues.md).
