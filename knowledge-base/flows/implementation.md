---
type: Workflow
title: Implementation
description: How Factory turns a ready issue into a pull request.
sources:
  - https://github.com/Konijnendijk/factory/issues/16
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-02T19:38:40Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-12-02T19:39:23Z"
---

# Implementation

Implement an issue and open a PR. Use repository-provided:

- Implementation instructions specific per issue type
- CI setup, runnable locally
- PR template

```plantuml
@startuml
start
:Receive issue webhook;
repeat
  :Read the issue;
  if (Is the issue open and labeled\n**factory-managed** and **ready-for-implementation**?) then (yes)
  else (no)
    stop
  endif
  if (Does an open pull request exist?) then (yes)
    stop
  else (no)
  endif
backward:Apply **blocked** and wait\nfor a dependency to close;
repeat while (Does **Dependencies** list any open\nsame-repository issue or PR?) is (yes) not (no)
:Remove **blocked** if present;
note right: A PR closure clears that dependency,\neven without a merge.
:Identify the issue type\nfrom its label or field;
:Read the instructions for that type;
:Evaluate the work and\nwrite or update the plan;
while (Do steps remain or\nare local checks failing?) is (yes)
  :Hand the next step\nto the implementer;
  :Implement and commit the step;
  :Run local CI checks;
  :Reassess and update the plan;
endwhile (no)
:Push the commits and the plan;
:Write PR description;
:Open a pull request with\na closing reference to the issue;
:Remove **ready-for-implementation**;
stop
@enduml
```
