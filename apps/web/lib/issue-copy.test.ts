import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Issue } from '../mock-data/issues';
import { buildIssueCopyDraft } from './issue-copy';

const source = {
   id: 'issue-1',
   identifier: 'ENG-7',
   title: 'Fix login timeout',
   description: 'Steps to reproduce',
   status: { id: 'in-progress', name: 'In Progress', color: '#f2c94c', category: 'started' },
   assignee: { id: 'm-1', name: 'Ann' },
   priority: { id: 'high', name: 'High' },
   estimate: 3,
   labels: [{ id: 'bug', name: 'Bug', color: '#f00' }],
   createdAt: '2026-11-01',
   updatedAt: '2026-11-02T00:00:00.000Z',
   statusChangedAt: '2026-11-02T00:00:00.000Z',
   cycleId: 'cycle-9',
   teamId: 'ENG',
   project: { id: 'p-1', teamId: 'ENG' },
   projectId: 'p-1',
   parentIssueId: 'issue-0',
   subissues: ['ENG-8'],
   rank: '0|aaa:',
   dueDate: '2026-12-24',
   milestone: 'Beta',
   creatorId: 'm-2',
   isSubscribed: true,
} as unknown as Issue;

describe('buildIssueCopyDraft', () => {
   it('copies the issue properties into a new unsaved draft titled as a copy', () => {
      const draft = buildIssueCopyDraft(source);
      assert.equal(draft.title, 'Fix login timeout (copy)');
      assert.equal(draft.description, 'Steps to reproduce');
      assert.equal(draft.status, source.status);
      assert.equal(draft.assignee, source.assignee);
      assert.equal(draft.priority, source.priority);
      assert.equal(draft.estimate, 3);
      assert.deepEqual(draft.labels, source.labels);
      assert.notEqual(draft.labels, source.labels, 'labels are a new array');
      assert.equal(draft.cycleId, 'cycle-9');
      assert.equal(draft.project, source.project);
      assert.equal(draft.teamId, 'ENG');
      assert.equal(draft.milestone, 'Beta');
      assert.equal(draft.dueDate, '2026-12-24');
      assert.equal(draft.parentIssueId, 'issue-0');
   });

   it('drops identity, history, and per-member state', () => {
      const draft = buildIssueCopyDraft(source);
      assert.equal(draft.id, 'draft');
      assert.equal(draft.identifier, '');
      assert.equal(draft.rank, '');
      assert.deepEqual(draft.subissues, []);
      assert.equal(draft.creatorId, undefined);
      assert.equal(draft.isSubscribed, undefined);
      assert.equal(draft.updatedAt, undefined);
      assert.equal(draft.statusChangedAt, undefined);
   });
});
