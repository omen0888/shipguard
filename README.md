# ShipGuard — pre-ship audit agent for Jira

ShipGuard answers one question for software teams, honestly and in seconds:
**is this Jira issue actually ready to ship, and if not, what exactly is
missing?**

Built for Atlassian Codegeist 2026 (Apps for Software Teams), with entries
for the **Best Rovo Agent** and **Best Atlassian MCP** bonus prizes.

## What it does

One audit engine, three surfaces:

1. **Rovo agent** (`rovo:agent`) — chat with ShipGuard in Jira:
   "Audit PROJ-123 before we ship it" or "What is not ready in project PROJ?"
2. **MCP tools** (`rovo:mcp`) — the same two actions exposed as tools for
   Rovo Studio custom agents and, when a site admin enables it, third-party
   MCP clients: `audit-issue` and `audit-project`.
3. **Jira issue panel** (UI Kit) — open any issue and see its readiness
   score, verdict, blockers, and gaps without leaving the issue.

### The audit

Each issue is scored out of 100 across nine checks, all read live from the
Jira REST API as the invoking user (`api.asUser().requestJira`, scope
`read:jira-work` only — ShipGuard never writes to your Jira):

| Check | Points |
| --- | --- |
| Clear summary | 10 |
| Description explains the change | 20 |
| Acceptance criteria present (Given/When/Then or checklist) | 20 |
| Has an assignee | 10 |
| Status is on a ship track (review / QA / done) | 10 |
| No unresolved blockers (issue links) | 15 |
| Priority set | 5 |
| Has an estimate (story points or time) | 5 |
| Subtasks complete | 5 |

Verdicts: **Ready** (85+), **Almost ready** (65–84), **Not ready** (<65),
and **Blocked** whenever an unresolved "is blocked by" issue exists —
whatever the score says. Every gap comes with the concrete fix, most
important first. Risk labels (`security`, `breaking-change`, `do-not-ship`,
…) and Highest priority are surfaced for the release owner.

The project audit runs the same checks over the most recently updated open
issues in a project (JQL search) and reports the average score, ready /
blocked counts, and the worst issues first — a release-readiness snapshot
in one chat message.

## Why

Release calls are usually made on vibes: the ticket "looks done". The
failures that actually slip releases are boring and visible in the issue
itself — no acceptance criteria, an unresolved blocker nobody re-checked,
no owner, still "In Progress". ShipGuard makes that check mechanical,
instant, and impossible to soften: the score is computed from the issue
data, not generated, so the agent cannot hallucinate readiness.

## Project layout

```
manifest.yml            rovo:agent + rovo:mcp + action + jira:issuePanel
src/audit.js            pure scoring engine (no Forge imports, unit tested)
src/index.js            action handlers + issue-panel resolver (Jira REST)
src/frontend/index.jsx  UI Kit issue panel
test/audit.test.js      node --test suite for the audit engine
SUBMISSION.md           Devpost submission draft
VIDEO-SCRIPT.md         demo video script (<5 minutes)
```

## Run the tests

```bash
npm test
```

## Deploy (owner steps)

Requires an Atlassian account, a Jira Cloud site with Rovo enabled, and
Node.js 22+.

```bash
npm install
npx forge login          # Atlassian account + API token
npx forge register       # creates the app id and writes it to manifest.yml
npx forge deploy         # build + deploy
npx forge install        # choose Jira, confirm read:jira-work, enter site URL
```

Then, in Jira: open an issue to see the **ShipGuard audit** panel, or open
Rovo chat, pick the **ShipGuard** agent, and ask it to audit an issue key.

For the MCP tools in Rovo Studio: create a custom agent, **Tools → Add
tools → Connected apps → ShipGuard**, add both tools, publish. For
third-party MCP clients, a site admin enables tool exposure under
Atlassian Administration → Apps → Connected apps; the endpoint is
`https://mcp.atlassian.com/forge/<appId>`.

For judges: after `forge deploy`, generate a shareable installation link
with `npx forge install --share` (or from the developer console) and put
it in the Devpost submission so judges can install ShipGuard on their own
test site.

## Permissions & safety

- Single scope: `read:jira-work`. Read-only by design (`actionVerb: GET`).
- All Jira calls run `asUser()`: ShipGuard can only see issues the person
  invoking it can already see.
- No external network calls, no storage, no data leaves Atlassian Cloud.
