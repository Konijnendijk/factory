---
type: Workflow
title: Pull request comments
description: How Factory applies review feedback to an open pull request.
generated:
  by: codex/gpt-6
  at: "2026-11-29T10:27:56Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
---

# Pull request comments

Reuse the planning, implementation, and local CI loop from the [implementation workflow](implementation.md).

```plantuml
@startuml
start
:Receive pull request comment webhook;
if (Is the pull request open and\nlabeled **factory-managed**?) then (yes)
else (no)
  stop
endif
if (Does the comment start with\na mention of the GitHub bot?) then (yes)
else (no)
  stop
endif
:Post a PR comment saying\nthe bot is handling the feedback;
:Read the comment and\nthe pull request context;
:Use the implementation loop\nto address the feedback;
if (Did implementation succeed?) then (yes)
  :Push the commits and updated plan\nto the existing pull request branch;
else (no)
endif
:Edit the bot's status comment\nwith the result or error;
stop
@enduml
```
