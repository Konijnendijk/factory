# Knowledge base change log

## 2026-11-30

- Updated the [refinement diagram](flows/refinement.md#refinement) to show one Factory flow triggered by an issue webhook. A matching PR blocks assessment even if it has closed or merged. If one opens during assessment, Factory discards the result.
- Moved the bootstrap PR guard into the [refinement diagram](flows/refinement.md#refinement), showing all three checks. The [matching rules](../bootstrap/README.md#refinement-pr-guard) remain in the bootstrap README.

## 2026-11-29

- Documented the bootstrap-only PR guard in [Refinement](flows/refinement.md#refinement), including why closed and merged PRs still block refinement.
- Initialized the OKF bundle and added the [authoring guide](writing-knowledge-entries.md).
- Documented the [refinement, implementation, and pull request comments workflows](flows/index.md).
- Added the bot mention and status updates to [pull request comments](flows/pr-comments.md) and documented [spec to issues](flows/spec-to-issues.md).
