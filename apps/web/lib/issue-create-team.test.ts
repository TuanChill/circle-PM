import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Issue } from '../mock-data/issues';
import type { Status } from './workflow-status';
import { moveIssueDraftToTeam, resolveIssueTeamId } from './issue-create-team';

const toDo = { id: 'to-do', name: 'Todo', category: 'unstarted' } as Status;
const backlog = { id: 'backlog', name: 'Backlog', category: 'backlog' } as Status;
const custom = { id: 'custom-eng', name: 'QA', category: 'started', teamId: 'ENG' } as Status;

describe('resolveIssueTeamId', () => {
   it('uses the selected project team when the page has no team context', () => {
      assert.equal(resolveIssueTeamId({ teamId: 'ENG' }, undefined), 'ENG');
   });

   it('prefers the selected project team over the page team', () => {
      assert.equal(resolveIssueTeamId({ teamId: 'ENG' }, 'DESIGN'), 'ENG');
   });

   it('falls back to the page team when no project is selected', () => {
      assert.equal(resolveIssueTeamId(undefined, 'DESIGN'), 'DESIGN');
      assert.equal(resolveIssueTeamId(undefined, undefined), undefined);
   });
});

describe('moveIssueDraftToTeam', () => {
   const draft = {
      title: 'Keep me',
      status: custom,
      cycleId: 'cycle-eng',
      labels: [
         { id: 'shared', teamId: null },
         { id: 'eng', teamId: 'ENG' },
         { id: 'design', teamId: 'DESIGN' },
      ],
   } as unknown as Issue;

   it('drops values owned by another team and keeps the rest', () => {
      const moved = moveIssueDraftToTeam(draft, 'DESIGN', [backlog, toDo]);
      assert.equal(moved.title, 'Keep me');
      assert.equal(moved.cycleId, '');
      assert.equal(moved.status, toDo);
      assert.deepEqual(
         moved.labels.map((label) => label.id),
         ['shared', 'design']
      );
   });

   it('keeps a status shared by every team', () => {
      const moved = moveIssueDraftToTeam({ ...draft, status: backlog }, 'DESIGN', [backlog, toDo]);
      assert.equal(moved.status, backlog);
   });
});
