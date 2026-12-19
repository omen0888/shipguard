import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adfToText,
  auditIssueData,
  formatAuditReport,
  formatProjectReport,
} from '../src/audit.js';

const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: text.split('\n').map((line) => ({
    type: 'paragraph',
    content: [{ type: 'text', text: line }],
  })),
});

const readyIssue = {
  key: 'PROJ-1',
  fields: {
    summary: 'Add password reset via email link',
    description: adf(
      'Users who forget their password currently contact support. ' +
        'This adds a self-service reset link emailed to the account address, ' +
        'valid for 30 minutes, single use.\n' +
        'Acceptance criteria:\n' +
        'Given a registered user, when they request a reset, then an email arrives within 1 minute.\n' +
        'Given an expired link, when it is opened, then a clear error is shown.'
    ),
    status: { name: 'In Review', statusCategory: { key: 'indeterminate' } },
    assignee: { displayName: 'Darus' },
    labels: ['auth'],
    priority: { name: 'High' },
    issuelinks: [],
    subtasks: [],
    customfield_10016: 5,
  },
};

const messyIssue = {
  key: 'PROJ-2',
  fields: {
    summary: 'Fix it',
    description: null,
    status: { name: 'To Do', statusCategory: { key: 'new' } },
    assignee: null,
    labels: ['security'],
    priority: null,
    issuelinks: [
      {
        type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
        inwardIssue: {
          key: 'PROJ-9',
          fields: {
            summary: 'Rotate leaked API keys',
            status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
          },
        },
      },
    ],
    subtasks: [
      { key: 'PROJ-3', fields: { status: { name: 'To Do', statusCategory: { key: 'new' } } } },
    ],
  },
};

test('adfToText extracts paragraph text', () => {
  assert.match(adfToText(adf('hello\nworld')), /hello\nworld/);
  assert.equal(adfToText(null), '');
});

test('a complete issue scores high and is Ready', () => {
  const result = auditIssueData(readyIssue);
  assert.equal(result.verdict, 'Ready');
  assert.ok(result.score >= 85, `score was ${result.score}`);
  assert.equal(result.gaps.length, 0);
  assert.equal(result.blockers.length, 0);
});

test('a messy blocked issue is Blocked with named gaps', () => {
  const result = auditIssueData(messyIssue);
  assert.equal(result.verdict, 'Blocked');
  assert.ok(result.score < 65, `score was ${result.score}`);
  assert.deepEqual(result.blockers.map((b) => b.key), ['PROJ-9']);
  const gapIds = result.gaps.map((g) => g.id);
  assert.ok(gapIds.includes('description'));
  assert.ok(gapIds.includes('acceptance-criteria'));
  assert.ok(gapIds.includes('assignee'));
  assert.ok(result.risks.some((r) => r.includes('security')));
});

test('a done blocker does not block', () => {
  const issue = structuredClone(messyIssue);
  issue.fields.issuelinks[0].inwardIssue.fields.status = {
    name: 'Done',
    statusCategory: { key: 'done' },
  };
  const result = auditIssueData(issue);
  assert.equal(result.blockers.length, 0);
  assert.notEqual(result.verdict, 'Blocked');
});

test('reports are readable and name the score', () => {
  const report = formatAuditReport(auditIssueData(messyIssue));
  assert.match(report, /PROJ-2/);
  assert.match(report, /BLOCKERS/);
  const project = formatProjectReport('PROJ', [
    auditIssueData(readyIssue),
    auditIssueData(messyIssue),
  ]);
  assert.match(project, /average ShipGuard score/);
  assert.match(project, /Blocked: 1/);
});
