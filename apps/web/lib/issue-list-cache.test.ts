import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import { issueKeys } from '@/hooks/queries/keys';
import type { Issue } from '@/mock-data/issues';
import { applyOptimisticIssueUpdate } from './issue-list-cache';

const makeIssue = (id: string, milestone: string) =>
   ({ id, identifier: `ENG-${id}`, title: `Issue ${id}`, milestone }) as Issue;

const boardKey = issueKeys.list({ teamId: 'team' });
const projectKey = issueKeys.list({ projectId: 'project' });

function clientWithLists() {
   const queryClient = new QueryClient();
   queryClient.setQueryData(boardKey, [makeIssue('1', 'Alpha'), makeIssue('2', 'Alpha')]);
   queryClient.setQueryData(projectKey, [makeIssue('1', 'Alpha')]);
   return queryClient;
}

const read = (queryClient: QueryClient, key: readonly unknown[]) =>
   queryClient.getQueryData<Issue[]>(key)!.map(({ title, milestone }) => [title, milestone]);

describe('optimistic issue list updates', () => {
   it('changes the issue in every cached list and leaves other issues alone', async () => {
      const queryClient = clientWithLists();
      await applyOptimisticIssueUpdate(queryClient, '1', { milestone: 'Beta' });
      assert.deepEqual(read(queryClient, boardKey), [
         ['Issue 1', 'Beta'],
         ['Issue 2', 'Alpha'],
      ]);
      assert.deepEqual(read(queryClient, projectKey), [['Issue 1', 'Beta']]);
   });

   it('rolls back only the rejected fields', async () => {
      const queryClient = clientWithLists();
      const rollback = await applyOptimisticIssueUpdate(queryClient, '1', { milestone: 'Beta' });
      await applyOptimisticIssueUpdate(queryClient, 'ENG-1', { title: 'Renamed' });
      rollback();
      assert.deepEqual(read(queryClient, projectKey), [['Renamed', 'Alpha']]);
   });
});
