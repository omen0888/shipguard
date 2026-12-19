import api, { route } from '@forge/api';
import Resolver from '@forge/resolver';
import {
  auditIssueData,
  formatAuditReport,
  formatProjectReport,
} from './audit.js';

// Fields the audit engine reads. Keeping the list explicit keeps payloads
// small and the required scope at read:jira-work only.
const AUDIT_FIELDS = [
  'summary',
  'description',
  'status',
  'assignee',
  'labels',
  'priority',
  'issuelinks',
  'subtasks',
  'timeoriginalestimate',
  'aggregatetimeoriginalestimate',
  'customfield_10016', // story points (common)
  'customfield_10028', // story points (alternative)
].join(',');

const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]*-\d+$/i;
const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/i;

async function fetchIssue(issueKey) {
  // asUser(): the audit only ever sees issues the invoking user can see.
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=${AUDIT_FIELDS}`);
  if (!response.ok) {
    throw new Error(
      `Could not fetch issue ${issueKey} (Jira returned ${response.status}). ` +
        'Check the issue key and that you have permission to view it.'
    );
  }
  return response.json();
}

/** Rovo agent action + MCP tool: audit one issue. */
export async function auditIssue(payload) {
  const issueKey = String(payload?.issueKey || '').trim().toUpperCase();
  if (!ISSUE_KEY_PATTERN.test(issueKey)) {
    return 'Please give me a valid Jira issue key, for example PROJ-123.';
  }
  try {
    const issue = await fetchIssue(issueKey);
    return formatAuditReport(auditIssueData(issue));
  } catch (error) {
    return error.message;
  }
}

/** Rovo agent action + MCP tool: audit open issues in a project. */
export async function auditProject(payload) {
  const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
  if (!PROJECT_KEY_PATTERN.test(projectKey)) {
    return 'Please give me a valid Jira project key, for example PROJ.';
  }
  const requested = Number(payload?.maxIssues) || 10;
  const maxIssues = Math.min(25, Math.max(1, requested));
  try {
    const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jql: `project = ${projectKey} AND statusCategory != Done ORDER BY updated DESC`,
        fields: AUDIT_FIELDS.split(','),
        maxResults: maxIssues,
      }),
    });
    if (!response.ok) {
      return (
        `Could not search project ${projectKey} (Jira returned ${response.status}). ` +
        'Check the project key and your permissions.'
      );
    }
    const data = await response.json();
    const results = (data.issues || []).map((issue) => auditIssueData(issue));
    return formatProjectReport(projectKey, results);
  } catch (error) {
    return `Project audit failed: ${error.message}`;
  }
}

// Issue-panel resolver: audits the issue the panel is opened on.
const resolver = new Resolver();
resolver.define('getAudit', async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) {
    return { error: 'No issue in context. Open ShipGuard from a Jira issue.' };
  }
  try {
    const issue = await fetchIssue(issueKey);
    return { audit: auditIssueData(issue) };
  } catch (error) {
    return { error: error.message };
  }
});

export const handler = resolver.getDefinitions();
