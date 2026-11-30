---
type: Workflow
title: Refinement
description: How Factory determines whether an issue is ready for implementation.
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-30T18:53:07Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-11-29T22:33:47Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-11-30T18:42:18Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-11-30T18:54:05Z"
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
if (Has a matching PR ever opened,\neven if it has since closed or merged?) then (yes)
  stop
endif
:Look up missing context\nin the knowledge base;
:Assess the issue;
if (Has a matching PR opened\nsince the first check?) then (yes)
  :Discard result;
  stop
endif
if (Any inconsistencies or\nopen questions?) then (yes)
  :Flag inconsistencies\nand ask open questions;
  :Add **pending-questions**;
else (no)
  :Add **ready-for-implementation**;
endif
stop
@enduml
```
