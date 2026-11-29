---
type: Workflow
title: Spec to issues
description: How Factory creates GitHub issues from a specification introduced by a closed pull request.
generated:
  by: codex/gpt-6
  at: "2026-11-29T10:27:56Z"
verified:
  - by: "human:konijnendijk"
    at: "2026-11-29T10:30:58Z"
---

# Spec to issues

On a closed pull request, start a comment with `@BOT spec-to-issues`. Replace `@BOT` with the GitHub bot's handle.

Use repository-provided:

- Spec to issue guidelines
- Issue template

```plantuml
@startuml
start
:Receive pull request comment webhook;
if (Is the pull request closed?) then (yes)
else (no)
  stop
endif
if (Does the comment start with a bot mention\nfollowed by **spec-to-issues**?) then (yes)
else (no)
  stop
endif
:Review Markdown files added by the pull request;
if (Did the pull request add a new spec?) then (yes)
else (no)
  stop
endif
:Read the spec, repository instructions,\nand issue template;
:Follow the instructions to draft issues\nfrom the spec using the template;
:Create the issues on GitHub;
stop
@enduml
```
