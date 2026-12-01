import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { describe, it } from 'node:test';
import {
   getNextIssueFocusId,
   initialIssueSelectionState,
   issueSelectionReducer,
} from './issue-selection';
import { runBulkIssueUpdate } from './issue-bulk-update';
import { getBulkIssueStatusOptions } from './issue-bulk-status';
import { getBulkIssueAssigneeOptions } from './issue-bulk-assignee';

describe('issueSelectionReducer', () => {
   it('toggles an issue and uses it as the anchor for a later range', () => {
      const selected = issueSelectionReducer(initialIssueSelectionState, {
         type: 'toggle',
         issueId: 'ISS-2',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3'],
      });

      assert.deepEqual(selected, { selectedIds: ['ISS-2'], anchorId: 'ISS-2', rangeIds: [] });

      const deselected = issueSelectionReducer(selected, {
         type: 'toggle',
         issueId: 'ISS-2',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3'],
      });
      assert.deepEqual(deselected, { selectedIds: [], anchorId: null, rangeIds: [] });
   });

   it('extends a selection across flattened groups in either direction', () => {
      const first = issueSelectionReducer(initialIssueSelectionState, {
         type: 'toggle',
         issueId: 'ISS-3',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3', 'ISS-4'],
      });

      const range = issueSelectionReducer(first, {
         type: 'extend-range',
         issueId: 'ISS-1',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3', 'ISS-4'],
      });

      assert.deepEqual(range, {
         selectedIds: ['ISS-1', 'ISS-2', 'ISS-3'],
         anchorId: 'ISS-3',
         rangeIds: ['ISS-1', 'ISS-2', 'ISS-3'],
      });
   });

   it('shrinks a keyboard range while preserving independent selections', () => {
      const first = issueSelectionReducer(initialIssueSelectionState, {
         type: 'toggle',
         issueId: 'ISS-1',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3', 'ISS-4'],
      });
      const anchor = issueSelectionReducer(first, {
         type: 'toggle',
         issueId: 'ISS-3',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3', 'ISS-4'],
      });
      const expanded = issueSelectionReducer(anchor, {
         type: 'extend-range',
         issueId: 'ISS-4',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3', 'ISS-4'],
      });
      const shrunk = issueSelectionReducer(expanded, {
         type: 'extend-range',
         issueId: 'ISS-3',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3', 'ISS-4'],
      });

      assert.deepEqual(shrunk, {
         selectedIds: ['ISS-1', 'ISS-3'],
         anchorId: 'ISS-3',
         rangeIds: ['ISS-3'],
      });
   });

   it('selects only currently visible issues and prunes issues hidden by filters', () => {
      const all = issueSelectionReducer(initialIssueSelectionState, {
         type: 'select-all',
         issueIds: ['ISS-1', 'ISS-2', 'ISS-3'],
      });
      const unchanged = issueSelectionReducer(all, {
         type: 'retain-visible',
         issueIds: ['ISS-1', 'ISS-2', 'ISS-3'],
      });
      const visible = issueSelectionReducer(all, {
         type: 'retain-visible',
         issueIds: ['ISS-2', 'ISS-3'],
      });

      assert.deepEqual(all.selectedIds, ['ISS-1', 'ISS-2', 'ISS-3']);
      assert.equal(unchanged, all);
      assert.deepEqual(visible, {
         selectedIds: ['ISS-2', 'ISS-3'],
         anchorId: null,
         rangeIds: [],
      });
   });

   it('ignores ranges whose endpoints are not visible', () => {
      const range = issueSelectionReducer(initialIssueSelectionState, {
         type: 'extend-range',
         issueId: 'ISS-2',
         orderedIds: ['ISS-1', 'ISS-2', 'ISS-3'],
         fromId: 'ISS-hidden',
      });

      assert.deepEqual(range, initialIssueSelectionState);
   });
});

describe('getNextIssueFocusId', () => {
   const visibleIssueIds = ['ENG-1', 'ENG-2', 'ENG-3', 'ENG-4'];

   it('starts at the nearest end when no issue is highlighted', () => {
      assert.equal(getNextIssueFocusId(visibleIssueIds, null, 'down'), 'ENG-1');
      assert.equal(getNextIssueFocusId(visibleIssueIds, null, 'up'), 'ENG-4');
   });

   it('moves through the flattened list without wrapping at either end', () => {
      assert.equal(getNextIssueFocusId(visibleIssueIds, 'ENG-2', 'down'), 'ENG-3');
      assert.equal(getNextIssueFocusId(visibleIssueIds, 'ENG-3', 'up'), 'ENG-2');
      assert.equal(getNextIssueFocusId(visibleIssueIds, 'ENG-1', 'up'), null);
      assert.equal(getNextIssueFocusId(visibleIssueIds, 'ENG-4', 'down'), null);
   });

   it('handles an empty or stale visible issue list', () => {
      assert.equal(getNextIssueFocusId([], null, 'down'), null);
      assert.equal(getNextIssueFocusId(visibleIssueIds, 'ENG-hidden', 'down'), 'ENG-1');
   });
});

describe('runBulkIssueUpdate', () => {
   it('reports partial failures without abandoning other selected issues', async () => {
      const result = await runBulkIssueUpdate(
         ['ISS-1', 'ISS-2', 'ISS-3'],
         async (identifier) => {
            if (identifier === 'ISS-2') throw new Error('permission denied');
            return { identifier };
         },
         2
      );

      assert.deepEqual(result, {
         succeeded: [{ identifier: 'ISS-1' }, { identifier: 'ISS-3' }],
         failedIdentifiers: ['ISS-2'],
      });
   });

   it('keeps request concurrency within the configured limit', async () => {
      let active = 0;
      let peak = 0;

      await runBulkIssueUpdate(
         ['ISS-1', 'ISS-2', 'ISS-3', 'ISS-4', 'ISS-5'],
         async (identifier) => {
            active += 1;
            peak = Math.max(peak, active);
            await delay(2);
            active -= 1;
            return identifier;
         },
         2
      );

      assert.equal(peak, 2);
   });

   it('deduplicates identifiers and handles an empty selection', async () => {
      const update = async (identifier: string) => identifier;
      const duplicateResult = await runBulkIssueUpdate(['ISS-1', 'ISS-1'], update, 2);
      const emptyResult = await runBulkIssueUpdate([], update, 2);

      assert.deepEqual(duplicateResult, { succeeded: ['ISS-1'], failedIdentifiers: [] });
      assert.deepEqual(emptyResult, { succeeded: [], failedIdentifiers: [] });
   });

   it('rejects an invalid concurrency limit', async () => {
      await assert.rejects(
         runBulkIssueUpdate([], async (identifier) => identifier, 0),
         RangeError
      );
   });
});

describe('getBulkIssueStatusOptions', () => {
   const statuses = [
      {
         id: 'status-todo',
         teamId: 'team-a',
         name: 'Todo',
         color: '#888',
         category: 'unstarted' as const,
         icon: () => null,
      },
      {
         id: 'status-backlog',
         teamId: 'team-a',
         name: 'Backlog',
         color: '#888',
         category: 'backlog' as const,
         icon: () => null,
      },
      {
         id: 'status-other',
         teamId: 'team-b',
         name: 'Todo',
         color: '#888',
         category: 'unstarted' as const,
         icon: () => null,
      },
   ];

   it('returns only statuses owned by the common selected team', () => {
      assert.deepEqual(
         getBulkIssueStatusOptions(['team-a', 'team-a'], statuses).map((status) => status.id),
         ['status-todo', 'status-backlog']
      );
   });

   it('hides status actions for mixed, missing, or empty team selections', () => {
      assert.deepEqual(getBulkIssueStatusOptions(['team-a', 'team-b'], statuses), []);
      assert.deepEqual(getBulkIssueStatusOptions(['team-a', undefined], statuses), []);
      assert.deepEqual(getBulkIssueStatusOptions([], statuses), []);
   });
});

describe('getBulkIssueAssigneeOptions', () => {
   const members = [
      {
         id: 'member-a',
         name: 'Member A',
         email: 'a@example.test',
         role: 'Member',
         status: 'offline',
         timezone: 'UTC',
         teamIds: ['team-a', 'team-b'],
      },
      {
         id: 'member-b',
         name: 'Member B',
         email: 'b@example.test',
         role: 'Member',
         status: 'offline',
         timezone: 'UTC',
         teamIds: ['team-a'],
      },
      {
         id: 'member-c',
         name: 'Member C',
         email: 'c@example.test',
         role: 'Member',
         status: 'offline',
         timezone: 'UTC',
         teamIds: ['team-b'],
      },
   ];

   it('offers workspace members for same-workspace selections across teams', () => {
      assert.deepEqual(
         getBulkIssueAssigneeOptions(['team-a', 'team-b', 'team-a'], members).map(
            (member) => member.id
         ),
         ['member-a', 'member-b', 'member-c']
      );
   });

   it('includes a workspace member who is not yet a member of the selected team', () => {
      const workspaceOnlyMember = {
         id: 'member-workspace-only',
         name: 'Workspace Only',
         email: 'workspace-only@example.test',
         role: 'Member',
         status: 'offline',
         timezone: 'UTC',
         teamIds: [],
      };

      assert.deepEqual(getBulkIssueAssigneeOptions(['team-a'], [workspaceOnlyMember]), [
         workspaceOnlyMember,
      ]);
   });

   it('does not offer choices for empty or incomplete team scope', () => {
      assert.deepEqual(getBulkIssueAssigneeOptions([], members), []);
      assert.deepEqual(getBulkIssueAssigneeOptions(['team-a', undefined], members), []);
   });
});
