# GitHub webhook bridge

## Problem and intended outcome

Factory needs to deliver GitHub activity to Temporal so a workflow can respond to events for a single issue. An issue event and a pull request (PR) event linked to that issue must reach the same workflow. The first worker workflow verifies delivery by logging each signal. The bridge does not decide which events deserve a workflow response.

## Scope and non-goals

Extend the bridge and worker in the [Python app skeletons spec](python-app-skeletons.md). Cover GitHub webhook intake, issue routing, the initial Temporal connection and worker setup, and one logging workflow. Do not add business workflows or activities, invoke Pi, or replace the bootstrap poller. The existing [PR feedback](../knowledge-base/flows/pr-comments.md) and [spec-to-issues](../knowledge-base/flows/spec-to-issues.md) flows do not depend on closing links and remain unchanged.

## Requirements and constraints

### R1. Receive issue and PR activity

Receive authenticated GitHub App webhook deliveries for configured repositories. Forward every action of a supported issue or PR event when the delivery can be routed. Do not filter by actor, labels, issue or PR state, or whether the workflow uses the action. Distinguish an issue comment from a PR Conversation comment in `issue_comment`.

### R2. Resolve a single issue

Route a direct issue event by its repository and issue number. For a PR event, route to the first closing issue GitHub returns in the PR's base repository. Look for current links on each delivery. Skip only when GitHub confirms there is no same-repository closing issue. Do not use the PR number as a fallback or treat a failed lookup as an unlinked PR.

### R3. Deliver to an issue-scoped workflow

Use one Temporal Signal-With-Start call for each routable delivery. Use the same workflow ID for all events targeting the same issue. Pass the original event data and enough metadata to correlate the signal with the GitHub delivery and the routing decision.

### R4. Report delivery outcomes

Distinguish rejected input, intentional skips, accepted signals, and failures. Bound request processing by GitHub's response deadline. Provide a way to diagnose and redeliver failed deliveries without promising exactly-once delivery or ordering.

### R5. Set up Temporal and log each signal

Provide a repeatable local setup for a Temporal server, the bridge client, and a worker that registers one logging workflow. Log each received signal using structured metadata, without logging the webhook body or credentials. The workflow must not perform GitHub writes or start other workflows or activities.

## Acceptance criteria

| Criterion | Observable outcome | Requirements |
| --- | --- | --- |
| AC1 | A valid delivery from each family in the event inventory takes the documented route, including issue and PR Conversation comments. An action the workflow does not use is still forwarded when routable. Invalid signatures, malformed routing fields, and unauthorized repositories do not result in a GitHub lookup or Temporal call. | [R1](#r1-receive-issue-and-pr-activity) |
| AC2 | A PR with an earlier foreign reference and multiple local references signals only the first local issue in GitHub's returned order, even if the first local result is on a later page. An empty or fully foreign result produces no signal. Lookup failure produces an error, not a skip. | [R2](#r2-resolve-a-single-issue), [R4](#r4-report-delivery-outcomes) |
| AC3 | After a link appears, changes, or disappears, the next delivery targets the newly selected issue or skips if none remains. Already accepted signals stay in the original history. | [R2](#r2-resolve-a-single-issue) |
| AC4 | A first delivery starts an issue workflow and includes its signal. Later deliveries for the same issue, including linked PR events, signal the running execution. The same issue number in a different repository uses a different workflow ID. The signal contains the documented envelope and unmodified JSON payload. | [R3](#r3-deliver-to-an-issue-scoped-workflow) |
| AC5 | The bridge reports a routed delivery as successful only after Temporal accepts the signal. Failures return a non-success status within the request budget and produce a diagnostic an operator can use to find the delivery in GitHub. An operator can redeliver after recovery. | [R4](#r4-report-delivery-outcomes) |
| AC6 | The bridge and worker use the same local Temporal endpoint, namespace, and task queue. The worker logs the initial and later signals with their delivery IDs and event metadata, without emitting payload text or credentials. | [R5](#r5-set-up-temporal-and-log-each-signal) |

## High Level Design

### Components

The Python bridge resolves an issue and sends its signal to Temporal. The worker polls Temporal and runs the logging workflow independently of the webhook request.

```plantuml
@startuml
skinparam nodesep 75

component "GitHub\nApp webhooks and GraphQL API" as GitHub
component "Python bridge\nWebhook intake and issue routing" as Bridge
package "Temporal server\nLocal namespace: default" {
  component "Workflow service" as Temporal
  queue "factory-github-webhooks" as Tasks
}
component "Python worker\nGitHubIssueWebhookWorkflow\nLogs signal metadata only" as Worker

GitHub -down-> Bridge : Signed HTTPS POST
Bridge -up-> GitHub : Look up current closing issues\n(PR events only)
Bridge -right-> Temporal : Issue-scoped\nSignal-With-Start
Temporal -down-> Tasks : Schedules\nworkflow tasks
Worker -up-> Tasks : Polls for workflow tasks
@enduml
```

### Delivery sequence

Direct issue deliveries and PR deliveries linked to the same issue use the same workflow ID and `github_webhook` signal. The bridge waits for Temporal to accept the signal, not for the worker to log it.

```plantuml
@startuml
hide footbox

participant "GitHub\nwebhooks" as Webhooks
participant "Python bridge" as Bridge
participant "GitHub\nGraphQL API" as GraphQL
participant "Temporal\nserver" as Temporal

Webhooks -> Bridge : Signed webhook POST
Bridge -> Bridge : Verify signature on raw body before parsing;\nvalidate scope and routing fields for issue and PR events
alt Rejected input or intentional no-op
  Bridge --> Webhooks : 400 / 401 / 403 / 413 for rejected input\nor 204 for a valid ping or unrelated event
else Valid issue or PR event
  alt Direct issue event (including issue comments)
    Bridge -> Bridge : Use event repository and issue number
  else PR event (including PR Conversation comments)
    loop Fetch current links until first local match, valid exhaustion, or failure
      Bridge -> GraphQL : Read closingIssuesReferences page\nfor PR number in base repository
      GraphQL --> Bridge : Page or error
      Bridge -> Bridge : If valid, scan in GitHub's returned order; skip foreign issues
    end
    Bridge -> Bridge : If matched, use base repository and matched issue number
  end

  alt Confirmed unlinked PR (valid lookup exhausted with no local match)
    Bridge --> Webhooks : 204 No Content (no signal)
  else PR lookup fails or times out
    Bridge --> Webhooks : 503 Service Unavailable (no signal)
  else Encoded signal exceeds size limit
    Bridge --> Webhooks : 413 Payload Too Large (no signal)
  else Routable delivery within size limit
    Bridge -> Temporal : Signal-With-Start with github_webhook envelope\nfor the issue workflow ID, e.g. github-issue/octo/widgets/42
    alt Temporal accepts
      Temporal --> Bridge : Accepted (starts or reuses execution)
      Bridge --> Webhooks : 202 Accepted (does not wait for worker)
    else Signal-With-Start fails or times out
      Bridge --> Webhooks : 503 Service Unavailable
    end
  end
end
@enduml
```

### Webhook intake and event inventory

The Python bridge accepts JSON `POST` requests at a documented HTTPS webhook endpoint. Configure a GitHub App with read-only **Issues** and **Pull requests** repository permissions, subscribe to the event families below, and install it only on intended repositories. Validate `X-Hub-Signature-256` against the raw request bytes before parsing the JSON. Use `X-GitHub-Event` to select the event family and `X-GitHub-Delivery` to correlate the delivery. A valid setup `ping` needs no installation or repository route. For supported issue and PR events, check the signed `installation.id` and `repository` against configured installations and repositories before routing. Use credentials from the configured installation and query the configured GitHub API, not URLs supplied by a webhook.

The [GitHub webhook reference](https://docs.github.com/en/webhooks/webhook-events-and-payloads) defines the payloads. Treat the signed top-level `repository` as the event repository. The table identifies the subject within that repository; never pair a foreign issue's number with the event repository.

| Event family | Routing subject |
| --- | --- |
| `issues` | Route directly to `issue.number`. This includes label and milestone changes, edits, transfers, and closure. |
| `issue_comment` | Use `issue.number`. When `issue.pull_request` is present, the number identifies the PR and requires closing-link resolution. Otherwise the number identifies the issue directly. |
| `sub_issues` | For `parent_issue_*` use `sub_issue.number`; for `sub_issue_*` use `parent_issue.number`. Route to the issue on whose side GitHub delivered the event. |
| `issue_dependencies` | For `blocked_by_*` use `blocked_issue.number`; for `blocking_*` use `blocking_issue.number`. Route to the issue on whose side GitHub delivered the event. |
| `issue_relates_to` | Route directly to `issue.number`. Do not send an additional signal to `related_issue`, which can be absent on a cross-repository delivery. |
| `pull_request`, `pull_request_review`, `pull_request_review_comment`, `pull_request_review_thread` | Use `pull_request.number` and the base repository, not the fork that supplied the head branch. Resolve the closing issue for all actions, including synchronization, closing or merging, review submission or dismissal, and thread resolution. |

For relationship events use the documented subject, not a second issue mentioned in the payload. Reject missing or inconsistent routing fields rather than guessing which issue to use. For families with a fixed subject field, a new action needs no routing change. Review the inventory when GitHub adds an event family or an action with a new payload shape. Repository, check, project, and merge-group events have other primary subjects; do not infer an issue or PR route from incidental references in those events.

### Closing-issue lookup and link changes

For each PR delivery, query GitHub GraphQL for the PR by base repository and number. Read [`PullRequest.closingIssuesReferences`](https://docs.github.com/en/graphql/reference/pulls#object-pullrequest), requesting each issue's number and repository ID. Compare those IDs with the queried base repository's ID. Use the connection without `userLinkedOnly` or `excludeUserLinked` restrictions so both keyword-based and manual closing links can qualify. Do not parse bodies, branch names, or issue mentions.

“First” means the first matching node in the order GitHub returns for this connection. The bridge does not set `orderBy`. GitHub documents cursors but does not promise a default sort or link creation order, so do not sort locally or assume the UI and API orders match. Read `first` results and follow `pageInfo.endCursor` with `after` while `hasNextPage` is true. Skip foreign nodes, stop at the first local node, and confirm absence only after exhausting a valid connection. GraphQL errors, missing PR or connection data, invalid result nodes, a missing or repeated cursor for a required next page, and deadline exhaustion are lookup failures.

Resolve links at processing time, not at the time GitHub created the event. Do not cache a PR-to-issue mapping between deliveries. If an issue becomes the first local match, the next delivery goes to that issue. If another issue becomes first, the next delivery goes only to the new issue. If no local links remain, skip the next delivery. These rules also apply to the delivery that reports a PR edit and to operator redeliveries. Do not move past signals, notify the old target separately, or synthesize events for link changes that GitHub did not deliver.

### Temporal setup and signal contract

For local development, use a pinned Temporal CLI/server and the locked Python SDK. Start a local server with [`temporal server start-dev`](https://docs.temporal.io/cli). Configure both apps to use endpoint `localhost:7233` for host processes (or the server's service address in Compose), namespace `default`, and task queue `factory-github-webhooks`. Start the worker with `GitHubIssueWebhookWorkflow` registered on that queue, then start the bridge and send a signed test delivery. Document this sequence and how to inspect history and worker logs and stop the stack. For a non-local environment, provision a dedicated namespace and give both apps the same endpoint, namespace, and queue; use TLS and provision credentials outside source control. The local verification stack uses disposable state and test credentials.

Use the workflow ID `github-issue/<lowercase-owner>/<lowercase-repo>/<issue-number>`, for example `github-issue/octo/widgets/42`. The issue number is the positive decimal number within its repository, not a GitHub database ID. The ID is scoped to the configured Temporal namespace. A repository rename or issue transfer that changes the key does not migrate workflow history.

The bridge uses the Python SDK's [Signal-With-Start](https://python.temporal.io/temporalio.client.Client.html#start_workflow) to start `GitHubIssueWebhookWorkflow` with the `github_webhook` signal. Use the existing execution if running (`USE_EXISTING`), and allow a new execution under the same ID after closure (`ALLOW_DUPLICATE`). Do not check whether the workflow already exists or send a separate start and signal. Specify the workflow type, signal name, and versioned envelope as a wire contract so the bridge and worker do not import each other's packages.

The signal envelope contains a schema version (`1`), GitHub delivery ID, event name, action (or null when absent), canonical repository name, target issue number, source PR number (or null for a direct issue event), and the unchanged decoded GitHub JSON payload. Do not include request headers or transport credentials. The workflow stays open to receive signals, including after an issue or PR closes. Use Temporal's replay-aware workflow logger to record the workflow ID, delivery ID, event, action, issue number, and source PR number for each received signal. Do not log bodies, comment text, or secrets. Restrict access to Temporal histories and apply namespace retention controls because the histories contain the original webhook data.

### Acknowledgment and failure handling

Keep the initial bridge synchronous. Return `202 Accepted` only once Temporal accepts Signal-With-Start; this status does not mean the worker has handled the signal. Return `204 No Content` for a confirmed unlinked PR or an intentional no-op such as `ping` or an unrelated event. Reject invalid signatures or out-of-scope installations and repositories (`401` or `403`), malformed input (`400`), and requests exceeding the documented body or encoded signal size limit (`413`). Do not truncate payloads for Temporal.

Use a total request budget of at most eight seconds, including GitHub lookups and the Temporal call, to leave time for the response within [GitHub's ten-second deadline](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks). Return `503 Service Unavailable` if lookup or signaling fails or exhausts the budget. Log the outcome, stage, and delivery ID when available, without logging payloads, headers, or credentials. GitHub [does not automatically redeliver failures](https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries). After fixing a failure, an operator uses the delivery ID to find the failed delivery and request redelivery in GitHub. A timeout can occur after Temporal accepts the signal, so a redelivery can produce another signal with the same delivery ID. The bridge does not deduplicate, promise ordering, or enqueue deliveries for later processing.

## Testing plan

These checks apply to the future implementation. This Markdown-only change does not add or run them.

| Check | Level | What to verify | Coverage |
| --- | --- | --- | --- |
| Event classification | Unit | Use payload fixtures for every inventory row, both `issue_comment` subjects, both sides of each applicable relationship, and a valid unfamiliar action on a fixed-shape event. Include a forked PR. Verify direct issue events do not call the resolver and PR events always use it with the base repository and PR number. | R1, R2; AC1 |
| Closing-issue selection | Unit | Put foreign references before several local references, and put the first local reference on page two in a separate case. Preserve returned order, stop at the first local issue, and never fan out. For no links and foreign-only links, exhaust the connection and skip without using a PR number, body mention, or branch name. | R2; AC2 |
| Link lifecycle | Integration with stubbed GitHub | Deliver events for one PR before a link exists, after it appears, after the first local issue changes, and after the last local link disappears. Assert the sequence is no signal, issue A, issue B, no signal. Verify a redelivery uses current links and that there is no backfill or additional signal to the old issue. | R2; AC3 |
| Intake and dependency failures | Integration | Send bad signatures, unauthorized repositories, malformed routing data, and oversized payloads. Verify rejection with no downstream signal. Simulate a rate limit, incomplete or errored pagination, and a Temporal timeout. Verify a bounded `503` rather than `204` or `202`, with a safe diagnostic. Restore the dependency and redeliver the same ID; verify successful acceptance. | R1, R2, R4; AC1, AC2, AC5 |
| Webhook to Temporal | End-to-end local | Start the configured server, worker, and bridge. Post signed GitHub-shaped issue and linked PR comment and review deliveries, with a stub GitHub lookup. Assert a start and signal in one history, later signals in the same run with intact envelopes, and a different workflow for a different repository with the same issue number. Close a run and verify a later signal starts a new run under the same ID. Correlate logs by delivery ID and verify sample secrets in payloads and headers never appear in logs. | R3, R4, R5; AC4, AC5, AC6 |
| GitHub App delivery | Sandbox smoke | Use a sandbox installation to verify real GitHub signatures and GraphQL permissions. Test keyword and manual links, multiple references including a foreign issue, and the effect of editing or removing a link on later comments and reviews. Compare the chosen issue and worker log with the connection GitHub returns, including on closed or merged PRs. | R1, R2, R5; AC1, AC2, AC3, AC6 |

## Dependencies, risks and open decisions

Implementation depends on the [Python app skeletons](python-app-skeletons.md), a GitHub App installation with access to the configured repositories, and a Temporal server compatible with the Python SDK. Verify the app can see the required closing references and confirm actual payload shapes in the sandbox before relying on them. GitHub does not promise a stable ordering or snapshot across pages when links change during a lookup. The next delivery resolves links again.

GitHub's webhook size limit can exceed Temporal's signal limit, and sustained activity can reach workflow history limits. Document the effective size cap and monitor history as part of implementation. External payload storage, history rollover, and automated delivery recovery are outside this initial setup.
