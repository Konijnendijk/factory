---
type: Workflow
title: Refinement
description: How Factory determines whether an issue is ready for implementation.
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-30T18:41:37Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-11-29T22:33:47Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-11-30T18:42:18Z"
---

# Refinement

Use the clear-issue guidelines to assess the issue and the questions template to request clarification.

```plantuml
@startuml
start
if (Bootstrap poller?) then (yes)
  :Poll for open issues;
else (no)
  :Receive issue webhook;
endif
:Read the issue;
if (Has **factory-managed**?) then (yes)
  if (Has **pending-questions** or\n**ready-for-implementation**?) then (yes)
    stop
  else (no)
  endif
else (no)
  stop
endif
if (Bootstrap poller?) then (yes)
  if (Matching open, closed, or merged PR\nat discovery?) then (yes)
    stop
  endif
  :Queue refinement;
  if (Matching open, closed, or merged PR\nbefore dispatch?) then (yes)
    stop
  endif
  :Dispatch refinement;
endif
:Look up missing context\nin the knowledge base;
if (Bootstrap poller?) then (yes)
  :Draft refinement result;
  if (Matching open, closed, or merged PR\nbefore publication?) then (yes)
    :Discard result;
    stop
  endif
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
