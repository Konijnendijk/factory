---
type: Workflow
title: Refinement
description: How Factory determines whether an issue is ready for implementation.
generated:
  by: codex/gpt-6
  at: "2026-11-29T10:07:57Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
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
