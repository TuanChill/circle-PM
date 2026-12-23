import type { QueryClient } from '@tanstack/react-query';
import { issueKeys } from '@/hooks/queries/keys';
import type { Issue } from '@/mock-data/issues';

const matches = (issue: Issue, id: string) => issue.id === id || issue.identifier === id;

function patchIssueInLists(queryClient: QueryClient, id: string, patch: Partial<Issue>) {
   queryClient.setQueriesData<Issue[]>({ queryKey: issueKeys.lists() }, (list) =>
      list?.some((issue) => matches(issue, id))
         ? list.map((issue) => (matches(issue, id) ? { ...issue, ...patch } : issue))
         : list
   );
}

/**
 * Shows an issue change in every cached list before the server confirms it.
 * Returns a rollback that restores only the changed fields, so a rejected
 * update does not undo other changes made in the meantime.
 */
export async function applyOptimisticIssueUpdate(
   queryClient: QueryClient,
   id: string,
   patch: Partial<Issue>
): Promise<() => void> {
   // A list request already in flight would overwrite the change with older data.
   await queryClient.cancelQueries({ queryKey: issueKeys.lists() });

   const previous = queryClient
      .getQueriesData<Issue[]>({ queryKey: issueKeys.lists() })
      .flatMap(([, list]) => list ?? [])
      .find((issue) => matches(issue, id));
   if (!previous) return () => {};

   patchIssueInLists(queryClient, id, patch);
   const previousFields = Object.fromEntries(
      (Object.keys(patch) as (keyof Issue)[]).map((key) => [key, previous[key]])
   ) as Partial<Issue>;
   return () => patchIssueInLists(queryClient, id, previousFields);
}
