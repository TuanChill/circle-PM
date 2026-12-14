import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Issue } from '../mock-data/issues';
import { sortIssues } from './issue-sorting';

function makeIssue(id: string, overrides: Partial<Issue> = {}): Issue {
   return {
      id,
      identifier: id,
      title: id,
      description: '',
      status: { id: 'todo', name: 'Todo', color: '#999', category: 'unstarted', icon: () => null },
      assignee: null,
      priority: { id: 'no-priority', name: 'No priority', icon: () => null },
      labels: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      cycleId: '',
      rank: id,
      ...overrides,
   } as Issue;
}

const ids = (issues: Issue[]) => issues.map((issue) => issue.id).join(',');

describe('sortIssues', () => {
   it('orders manually by rank and by priority', () => {
      const issues = [
         makeIssue('b', {
            rank: '2',
            priority: { id: 'urgent', name: 'Urgent', icon: () => null },
         }),
         makeIssue('a', { rank: '1' }),
      ];
      assert.equal(ids(sortIssues(issues, 'manual')), 'a,b');
      assert.equal(ids(sortIssues(issues, 'priority')), 'b,a');
   });

   it('orders by workflow status category', () => {
      const done = makeIssue('done', {
         status: { id: 'd', name: 'Done', color: '#0f0', category: 'completed', icon: () => null },
      });
      const backlog = makeIssue('backlog', {
         status: { id: 'b', name: 'Backlog', color: '#999', category: 'backlog', icon: () => null },
      });
      assert.equal(ids(sortIssues([done, backlog], 'status')), 'backlog,done');
      assert.equal(ids(sortIssues([done, backlog], 'status', 'desc')), 'done,backlog');
   });

   it('keeps issues without the sorted value last in both directions', () => {
      const issues = [
         makeIssue('none'),
         makeIssue('late', { dueDate: '2026-03-01' }),
         makeIssue('soon', { dueDate: '2026-02-01' }),
      ];
      assert.equal(ids(sortIssues(issues, 'due-date')), 'soon,late,none');
      assert.equal(ids(sortIssues(issues, 'due-date', 'desc')), 'late,soon,none');
      const estimated = [
         makeIssue('x'),
         makeIssue('big', { estimate: 8 }),
         makeIssue('small', { estimate: 1 }),
      ];
      assert.equal(ids(sortIssues(estimated, 'estimate')), 'small,big,x');
   });

   it('orders by assignee name and falls back to priority for unknown keys', () => {
      const user = (name: string) => ({ id: name, name }) as Issue['assignee'];
      const issues = [
         makeIssue('z', { assignee: user('Zed') }),
         makeIssue('n'),
         makeIssue('a', { assignee: user('Ann') }),
      ];
      assert.equal(ids(sortIssues(issues, 'assignee')), 'a,z,n');
      assert.equal(ids(sortIssues(issues, 'unknown')), 'z,n,a');
   });
   it('orders by last update and by time spent in the current status', () => {
      const fresh = makeIssue('fresh', {
         updatedAt: '2026-03-02T00:00:00.000Z',
         statusChangedAt: '2026-03-01T00:00:00.000Z',
      });
      const stale = makeIssue('stale', {
         updatedAt: '2026-01-02T00:00:00.000Z',
         statusChangedAt: '2026-01-01T00:00:00.000Z',
      });
      const unknown = makeIssue('unknown');
      const issues = [fresh, unknown, stale];
      assert.equal(ids(sortIssues(issues, 'updated')), 'stale,fresh,unknown');
      assert.equal(ids(sortIssues(issues, 'updated', 'desc')), 'fresh,stale,unknown');
      // Ascending time in status: the issue that entered its status most recently first.
      assert.equal(ids(sortIssues(issues, 'time-in-status')), 'fresh,stale,unknown');
      assert.equal(ids(sortIssues(issues, 'time-in-status', 'desc')), 'stale,fresh,unknown');
   });
});
