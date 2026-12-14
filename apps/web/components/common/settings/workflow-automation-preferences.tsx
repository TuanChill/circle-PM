'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import QueryErrorState from '@/components/common/query-error-state';
import {
   getMemberPreferences,
   updateMemberPreferences,
   type MemberPreferences,
} from '@/lib/api/member-preferences';
import { SettingsCard, SettingsRow } from './shared';

const QUERY_KEY = ['member-preferences'] as const;

const ROWS: { key: keyof MemberPreferences; title: string; description: string }[] = [
   {
      key: 'autoAssignOnCreate',
      title: 'Auto-assign to self',
      description: 'When creating new issues, always assign them to yourself by default',
   },
   {
      key: 'autoAssignOnStart',
      title: 'On move to started status, assign to yourself',
      description:
         'When you move an unassigned issue to started, it will be automatically assigned to you',
   },
];

/** Persisted auto-assign switches; the server applies them on issue create and status change. */
export function WorkflowAutomationPreferences() {
   const queryClient = useQueryClient();
   const query = useQuery({ queryKey: QUERY_KEY, queryFn: getMemberPreferences });
   const mutation = useMutation({
      mutationFn: updateMemberPreferences,
      onSuccess: (preferences) => queryClient.setQueryData(QUERY_KEY, preferences),
      onError: (error) =>
         toast.error(error instanceof Error ? error.message : 'Could not save the preference'),
   });

   if (query.isError) {
      return (
         <QueryErrorState
            subject="automation preferences"
            error={query.error}
            onRetry={() => void query.refetch()}
         />
      );
   }

   return (
      <SettingsCard>
         {ROWS.map((row) => (
            <SettingsRow
               key={row.key}
               title={row.title}
               description={row.description}
               trailing={
                  <Switch
                     aria-label={row.title}
                     checked={query.data?.[row.key] ?? false}
                     disabled={query.isPending || mutation.isPending}
                     onCheckedChange={(checked) => mutation.mutate({ [row.key]: checked })}
                  />
               }
            />
         ))}
      </SettingsCard>
   );
}
