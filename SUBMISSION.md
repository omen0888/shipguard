# Devpost submission draft — ShipGuard

> Fill in the bracketed fields after deploy: installation link, video URL,
> repository URL. Category: **Apps for Software Teams**. Bonus prizes:
> **Best Rovo Agent** and **Best Atlassian MCP**.

## Project name

ShipGuard — pre-ship audit agent for Jira

## Tagline

Ask Rovo "is this ready to ship?" and get a score, the blockers, and the
exact fixes — computed from the issue itself, not vibes.

## Inspiration

Every slipped release I have seen was visible in the ticket before it
shipped: no acceptance criteria, an unresolved blocker nobody re-checked,
no assignee, status still "In Progress". Teams don't lack the data — they
lack a fast, honest check at the moment of the release call. ShipGuard is
that check, inside Jira, in chat, and as MCP tools any agent can call.

## What it does

ShipGuard audits Jira issues for ship-readiness and scores them out of
100 across nine checks read live from the Jira REST API: summary,
description completeness, acceptance criteria (Given/When/Then or
checklist detection in the ADF description), assignee, status readiness,
unresolved blockers from issue links, priority, estimate, and open
subtasks. The verdict is Ready / Almost ready / Not ready — or Blocked,
whenever an unresolved blocker exists, whatever the score says. Every gap
comes with the concrete fix, most important first.

Three surfaces, one engine:

- **Rovo agent** — "Audit PROJ-123 before we ship it" in Jira chat, or
  audit a whole project's open issues before a release.
- **MCP tools** (`rovo:mcp`) — `audit-issue` and `audit-project` exposed
  to Rovo Studio custom agents and third-party MCP clients, so any agent
  in your toolchain can gate on ship-readiness.
- **Issue panel** (UI Kit) — the score, verdict, blockers and gaps on the
  issue itself.

## How we built it

Atlassian Forge app on the Node.js 24 runtime. The manifest declares a
`rovo:agent` with a focused prompt (verdict first, blockers before gaps,
never invent issue data), two read-only `action` modules
(`actionVerb: GET`), a `rovo:mcp` module exposing the same actions as
tools with `app.rovo` discovery metadata, and a `jira:issuePanel` UI Kit
view. Handlers call the Jira REST API via `@forge/api`
(`api.asUser().requestJira`) with a single scope, `read:jira-work`, so
audits respect the invoking user's own permissions and ShipGuard can
never modify a customer's Jira. The scoring engine is a pure,
dependency-free module with a Node test suite, shared by all three
surfaces — the score is computed, not generated, so the agent cannot
hallucinate readiness.

## Challenges we ran into

- Acceptance criteria live inside ADF descriptions in many shapes;
  detecting them reliably (headings, Given/When/Then, checklists) without
  false positives took careful heuristics and tests.
- Blocker semantics in issue links are directional ("is blocked by" vs
  "blocks"); getting the direction right matters, because a wrong call
  either blocks a release needlessly or waves a blocked issue through.
- Story-point fields differ between Jira sites, so the estimate check
  accepts the common custom fields and time estimates.

## Accomplishments that we're proud of

- One deterministic engine behind agent, MCP tools, and panel — the same
  issue always gets the same score everywhere.
- Read-only, single-scope, as-user permissions: safe to install on a real
  production Jira.
- Blocked beats score: the one rule that prevents the most painful
  release surprises is enforced mechanically.

## What we learned

Rovo agents are most trustworthy when the LLM presents computed facts
instead of producing them. Splitting ShipGuard into a deterministic audit
engine plus a presentation prompt made the agent both more useful and
more honest. The `rovo:mcp` module made the same capability available to
every other agent with almost no extra code.

## What's next for ShipGuard

- Automation trigger: audit automatically when an issue moves to a
  release status, and comment the gaps back on the issue.
- Confluence release-notes cross-check: flag shipped issues missing from
  the release page.
- Team-configurable checks and weights per project.

## Built with

Atlassian Forge, Rovo (`rovo:agent`, `rovo:mcp`), Forge UI Kit
(`@forge/react`), `@forge/api`, `@forge/bridge`, `@forge/resolver`,
Jira REST API v3, Node.js 24.

## Try it

- Installation link: [PASTE FORGE INSTALLATION LINK]
- Demo video (<5 min): [PASTE YOUTUBE URL]
- Repository: [PASTE REPO URL]

Judges: install on any Jira Cloud site with Rovo enabled, open an issue
to see the ShipGuard panel, then ask the ShipGuard agent in Rovo chat to
audit that issue key. Try an issue with no description and a blocker link
to see a Blocked verdict, and a complete issue in review to see Ready.

## Bonus prize write-ups

### Best Rovo Agent

ShipGuard is a Rovo agent with a single, sharp job: the pre-ship audit.
Its prompt enforces an honest presentation contract — verdict and score
first, blockers before gaps, concrete fixes instead of vague advice, and
never invent issue details beyond what its actions return. Two GET
actions (`audit-issue`, `audit-project`) ground every answer in live Jira
data fetched as the invoking user. Conversation starters cover the two
real moments of use: auditing one issue before shipping, and scanning a
project before a release.

### Best Atlassian MCP

The same two actions are exposed through `rovo:mcp` as
`audit-issue` and `audit-project` tools with clear names, descriptions,
and typed inputs, plus `app.rovo` discovery metadata (tag, description,
keywords). Any Rovo Studio custom agent — or, with admin enablement, any
third-party MCP client — can call ShipGuard to gate work on
ship-readiness: a release agent can refuse to proceed while blockers are
open, a triage agent can route low-scoring issues back for criteria.
Read-only and as-user, so tool calls inherit the caller's Jira
permissions.
