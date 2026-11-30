---
type: Workflow
title: Pull request comments
description: How Factory applies review feedback to an open pull request.
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-30T19:37:59Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
  - by: openai-codex/gpt-6.2-sol
    at: "2026-11-30T19:38:59Z"
---

# Pull request comments

Reuse the planning, implementation, and local CI loop from the [implementation workflow](implementation.md).

```plantuml
@startuml
start
:Receive pull request comment or review webhook;
if (Is the pull request open and\nlabeled **factory-managed**?) then (yes)
else (no)
  stop
endif
if (Does the comment or review include\na leading mention of the GitHub bot?) then (yes)
else (no)
  stop
endif
:Post a PR comment saying\nthe bot is handling the feedback;
:Read the comment or review and\nthe pull request context;
:Use the implementation loop\nto address the feedback;
if (Did implementation succeed?) then (yes)
  :Push the commits and updated plan\nto the existing pull request branch;
else (no)
endif
:Edit the bot's status comment\nwith the result or error;
stop
@enduml
```
