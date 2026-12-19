# Demo video script — ShipGuard (<5 minutes, English)

Target runtime: about 4 minutes. Record screen + voiceover. Prepare two
Jira issues beforehand on the demo site:

- **Demo A (messy):** summary "Fix login", no description, unassigned,
  status To Do, label `security`, linked "is blocked by" an open issue.
- **Demo B (ready):** full description with acceptance criteria
  (Given/When/Then), assignee set, status In Review, priority High,
  story points set, no blockers.

## 0:00–0:30 — The problem

[Screen: a Jira board, release day.]

"Release day. Someone asks: is this ticket ready to ship? The honest
answer is usually buried in the issue — no acceptance criteria, a blocker
nobody re-checked, no owner. ShipGuard makes that check instant, inside
Jira."

## 0:30–1:30 — The Rovo agent

[Screen: Jira issue Demo A. Open Rovo chat, select ShipGuard agent.]

"ShipGuard is a Rovo agent. I ask it to audit this issue before we ship
it."

[Type: `Audit <DEMO-A> before we ship it`. Show the reply.]

"It fetches the issue live from Jira and scores it: low score, verdict
Blocked — because this issue is blocked by an open issue, and Blocked
beats the score. Then the gaps, most important first, each with the
concrete fix: add a description, add acceptance criteria, assign an
owner. And it flags the security label for the release owner."

## 1:30–2:15 — A ready issue + project audit

[Screen: ask `Audit <DEMO-B> before we ship it`.]

"Same check on a complete issue in review: high score, verdict Ready, no
gaps. The score is computed from the issue data by a deterministic
engine — the agent presents facts, it doesn't invent readiness."

[Type: `What is not ready in project <PROJ>?`]

"It also audits a whole project before a release: average score, how
many are ready, how many blocked, worst issues first."

## 2:15–3:00 — Issue panel

[Screen: open Demo A issue, show the ShipGuard audit panel.]

"The same audit lives on the issue itself as a UI Kit panel — score,
verdict, blockers, gaps — so anyone opening the ticket sees the release
risk without asking."

## 3:00–3:45 — MCP tools

[Screen: Rovo Studio custom agent with ShipGuard tools added, or manifest
snippet showing `rovo:mcp`.]

"And because the actions are exposed through the rovo:mcp module, any
agent can call ShipGuard as a tool. A release agent can refuse to proceed
while blockers are open. Everything is read-only, one scope —
read:jira-work — and runs as the invoking user, so ShipGuard only ever
sees what you can see, and never modifies your Jira."

## 3:45–4:15 — Close

[Screen: ShipGuard name / Devpost page.]

"ShipGuard: ask if it's ready to ship, get a score, the blockers, and
the exact fixes. Built on Forge with a Rovo agent, MCP tools, and an
issue panel — one honest engine behind all three. Thanks for watching."

## Recording checklist

- [ ] Demo issues A and B created, keys noted for the script above
- [ ] Rovo enabled on the demo site, ShipGuard installed, agent visible
- [ ] Browser zoom ~110%, notifications off, no personal data on screen
- [ ] Voiceover in English, total runtime under 5:00
- [ ] Upload public/unlisted per Devpost rules, paste URL into SUBMISSION.md
