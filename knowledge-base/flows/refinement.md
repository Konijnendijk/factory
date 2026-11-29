---
type: Workflow
title: Refinement
description: How Factory determines whether an issue is ready for implementation.
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-29T22:33:47Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-11-29T22:33:47Z"
---

# Refinement

Use the clear-issue guidelines to assess the issue and the questions template to request clarification.

```plantuml
@startuml
start
:Receive issue webhook;
:Read the issue;
if (Has **factory-managed**?) then (yes)
  if (Has **pending-questions** or\n**ready-for-implementation**?) then (yes)
    stop
  else (no)
  endif
else (no)
  stop
endif
:Look up missing context\nin the knowledge base;
if (Any inconsistencies or\nopen questions?) then (yes)
  :Flag inconsistencies\nand ask open questions;
  :Add **pending-questions**;
else (no)
  :Add **ready-for-implementation**;
endif
stop
@enduml
```

## Bootstrap PR guard

The general workflow above is unchanged. The [bootstrap poller](../../bootstrap/README.md#refinement-pr-guard) adds a check for pull requests (PRs) in the issue's repository. For issue `#N`, a PR matches if its head branch is exactly `factory/issue-N` or GitHub reports a closing reference to `#N` in that repository. Unrelated PRs, including PRs that only mention the issue, do not block refinement.

- At discovery, do not queue refinement when a matching PR exists.
- Before dispatch, check again and skip the queued run if a matching PR now exists.
- Before publishing a refinement result, check again and discard the result if a matching PR now exists. Do not post questions or change labels.

A matching PR shows that implementation reached the PR stage, even if that PR was later closed without merging or merged. Neither removing `ready-for-implementation` when the PR opens nor closing the PR makes the issue eligible for refinement again. The poller can only use the branch and closing references GitHub still exposes. If GitHub no longer exposes the only closing reference and the branch does not match, the poller does not recover the past association.
