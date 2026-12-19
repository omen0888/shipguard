// ShipGuard audit engine.
//
// Pure functions only: no Forge imports, so the scoring logic can be unit
// tested with plain Node (`npm test`) and reused by the Rovo agent actions,
// the MCP tools, and the issue-panel resolver.

const RISK_LABELS = [
  'risk',
  'risky',
  'high-risk',
  'security',
  'breaking-change',
  'needs-review',
  'blocked',
  'do-not-ship',
];

const DONE_STATUSES = ['done', 'closed', 'resolved', 'released', 'shipped'];
const READY_STATUSES = [
  'in review',
  'code review',
  'qa',
  'testing',
  'ready for qa',
  'ready to ship',
  'ready for release',
  'staging',
];

/** Extract plain text from an Atlassian Document Format (ADF) node. */
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  let text = '';
  if (node.type === 'text' && typeof node.text === 'string') {
    text += node.text;
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      text += adfToText(child);
      if (['paragraph', 'heading', 'listItem', 'tableCell'].includes(child.type)) {
        text += '\n';
      }
    }
  }
  return text;
}

function hasAcceptanceCriteria(descriptionText) {
  const t = descriptionText.toLowerCase();
  if (
    t.includes('acceptance criteria') ||
    t.includes('acceptance criterion') ||
    /\bac\s*:/.test(t) ||
    t.includes('given ') && t.includes('when ') && t.includes('then ')
  ) {
    return true;
  }
  // A checklist of at least two items counts as criteria.
  const checklistItems = (descriptionText.match(/^\s*[-*]\s*\[[ x]\]/gim) || []).length;
  return checklistItems >= 2;
}

function isDone(issue) {
  const category = issue?.fields?.status?.statusCategory?.key;
  if (category === 'done') return true;
  const name = (issue?.fields?.status?.name || '').toLowerCase();
  return DONE_STATUSES.includes(name);
}

/**
 * Audit one Jira issue object (REST API v3 shape).
 * Returns { key, summary, score, verdict, checks, gaps, blockers, risks }.
 * Each check: { id, label, passed, points, maxPoints, fix }.
 */
export function auditIssueData(issue) {
  const fields = issue?.fields || {};
  const key = issue?.key || 'UNKNOWN';
  const summary = fields.summary || '';
  const descriptionText = adfToText(fields.description).trim();
  const statusName = fields.status?.name || 'Unknown';
  const statusLower = statusName.toLowerCase();
  const labels = (fields.labels || []).map((l) => String(l).toLowerCase());
  const checks = [];
  const blockers = [];
  const risks = [];

  const add = (id, label, passed, maxPoints, fix, partialPoints) => {
    const points = passed ? maxPoints : partialPoints || 0;
    checks.push({ id, label, passed: Boolean(passed), points, maxPoints, fix });
  };

  // 1. Summary (10)
  add(
    'summary',
    'Clear summary',
    summary.trim().length >= 15,
    10,
    'Write a summary of at least a few words that says what changes for the user.',
    summary.trim().length > 0 ? 5 : 0
  );

  // 2. Description (20)
  add(
    'description',
    'Description explains the change',
    descriptionText.length >= 120,
    20,
    'Add a description: what is changing, why, and how to verify it.',
    descriptionText.length >= 40 ? 10 : descriptionText.length > 0 ? 5 : 0
  );

  // 3. Acceptance criteria (20)
  add(
    'acceptance-criteria',
    'Acceptance criteria present',
    hasAcceptanceCriteria(descriptionText),
    20,
    'Add acceptance criteria (Given/When/Then or a checklist) so QA knows what "done" means.'
  );

  // 4. Assignee (10)
  add(
    'assignee',
    'Has an assignee',
    Boolean(fields.assignee),
    10,
    'Assign an owner. Unassigned work does not ship, it drifts.'
  );

  // 5. Status readiness (10)
  const statusReady = isDone(issue) || READY_STATUSES.includes(statusLower);
  add(
    'status',
    `Status is ship-track (${statusName})`,
    statusReady,
    10,
    `Move the issue through review/QA before shipping; it is still "${statusName}".`,
    statusLower === 'in progress' ? 5 : 0
  );

  // 6. Blockers / links (15)
  const links = fields.issuelinks || [];
  for (const link of links) {
    const typeName = (link.type?.name || '').toLowerCase();
    const inward = (link.type?.inward || '').toLowerCase();
    const outward = (link.type?.outward || '').toLowerCase();
    const isBlockerType =
      typeName.includes('block') || inward.includes('blocked by') || outward.includes('blocks');
    if (!isBlockerType) continue;
    // "is blocked by" => the inward issue blocks this one.
    const blockingIssue = inward.includes('blocked by') ? link.inwardIssue : null;
    if (blockingIssue && !isDone(blockingIssue)) {
      blockers.push({
        key: blockingIssue.key,
        summary: blockingIssue.fields?.summary || '',
        status: blockingIssue.fields?.status?.name || 'Unknown',
      });
    }
  }
  add(
    'blockers',
    'No unresolved blockers',
    blockers.length === 0,
    15,
    blockers.length
      ? `Resolve or unlink blocker(s): ${blockers.map((b) => b.key).join(', ')}.`
      : ''
  );

  // 7. Priority + risk labels (5)
  const riskLabels = labels.filter((l) => RISK_LABELS.includes(l));
  for (const label of riskLabels) risks.push(`Risk label: ${label}`);
  if ((fields.priority?.name || '').toLowerCase() === 'highest') {
    risks.push('Priority is Highest - confirm the release owner knows.');
  }
  add(
    'priority',
    'Priority set',
    Boolean(fields.priority),
    5,
    'Set a priority so the release call is explicit, not assumed.'
  );

  // 8. Estimate (5) - story points custom field varies; accept time estimate too.
  const storyPoints =
    fields.customfield_10016 ?? fields.customfield_10028 ?? fields.storyPoints ?? null;
  const hasEstimate =
    (typeof storyPoints === 'number' && storyPoints > 0) ||
    Boolean(fields.timeoriginalestimate) ||
    Boolean(fields.aggregatetimeoriginalestimate);
  add(
    'estimate',
    'Has an estimate',
    hasEstimate,
    5,
    'Add a story-point or time estimate; unestimated work hides release risk.'
  );

  // 9. Subtasks / test evidence (5)
  const subtasks = fields.subtasks || [];
  const openSubtasks = subtasks.filter((s) => !isDone(s));
  if (openSubtasks.length > 0) {
    risks.push(`${openSubtasks.length} open subtask(s): ${openSubtasks.map((s) => s.key).join(', ')}`);
  }
  add(
    'subtasks',
    'Subtasks complete (or none)',
    openSubtasks.length === 0,
    5,
    'Close or explicitly defer the open subtasks before shipping.'
  );

  const score = checks.reduce((sum, c) => sum + c.points, 0);
  const gaps = checks
    .filter((c) => !c.passed)
    .sort((a, b) => b.maxPoints - a.maxPoints)
    .map((c) => ({ id: c.id, label: c.label, fix: c.fix, pointsLost: c.maxPoints - c.points }));

  let verdict;
  if (blockers.length > 0) verdict = 'Blocked';
  else if (score >= 85) verdict = 'Ready';
  else if (score >= 65) verdict = 'Almost ready';
  else verdict = 'Not ready';

  return {
    key,
    summary,
    status: statusName,
    assignee: fields.assignee?.displayName || null,
    score,
    verdict,
    checks,
    gaps,
    blockers,
    risks,
  };
}

/** Human/agent-readable report for one audit result. */
export function formatAuditReport(result) {
  const lines = [];
  lines.push(
    `${result.key}: "${result.summary}" - ShipGuard score ${result.score}/100, verdict: ${result.verdict}.`
  );
  lines.push(
    `Status: ${result.status}. Assignee: ${result.assignee || 'Unassigned'}.`
  );
  if (result.blockers.length > 0) {
    lines.push('BLOCKERS (must clear before shipping):');
    for (const b of result.blockers) {
      lines.push(`- ${b.key} "${b.summary}" (${b.status})`);
    }
  }
  if (result.gaps.length > 0) {
    lines.push('Gaps, most important first:');
    for (const gap of result.gaps) {
      lines.push(`- ${gap.label} (-${gap.pointsLost} pts): ${gap.fix}`);
    }
  } else {
    lines.push('No gaps found. Description, criteria, owner, status and links all check out.');
  }
  if (result.risks.length > 0) {
    lines.push('Risks to confirm with the release owner:');
    for (const risk of result.risks) lines.push(`- ${risk}`);
  }
  return lines.join('\n');
}

/** Project-level summary from a list of audit results. */
export function formatProjectReport(projectKey, results) {
  if (results.length === 0) {
    return `No open issues found in project ${projectKey} to audit.`;
  }
  const average = Math.round(
    results.reduce((sum, r) => sum + r.score, 0) / results.length
  );
  const blocked = results.filter((r) => r.verdict === 'Blocked');
  const ready = results.filter((r) => r.verdict === 'Ready');
  const lines = [
    `Project ${projectKey}: audited ${results.length} open issue(s), average ShipGuard score ${average}/100.`,
    `Ready: ${ready.length}. Blocked: ${blocked.length}.`,
    '',
  ];
  for (const r of [...results].sort((a, b) => a.score - b.score)) {
    const topGap = r.gaps[0] ? ` Top gap: ${r.gaps[0].label}.` : '';
    lines.push(`- ${r.key} ${r.score}/100 ${r.verdict} - "${r.summary}"${topGap}`);
  }
  return lines.join('\n');
}
