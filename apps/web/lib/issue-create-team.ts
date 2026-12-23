import type { Issue } from '@/mock-data/issues';
import type { Status } from '@/lib/workflow-status';

/**
 * Team a new issue is filed under. The project picked in the form wins, so any
 * workspace member can file into a project without first opening one of its teams.
 */
export function resolveIssueTeamId(
   project: Pick<NonNullable<Issue['project']>, 'teamId'> | undefined,
   contextTeamId: string | undefined
): string | undefined {
   return project?.teamId || contextTeamId;
}

/** Drops draft values owned by the previous team, which the API rejects for another team. */
export function moveIssueDraftToTeam(
   draft: Issue,
   teamId: string | undefined,
   defaultStatuses: Status[]
): Issue {
   const hasSharedStatus = defaultStatuses.some((item) => item.id === draft.status.id);
   return {
      ...draft,
      cycleId: '',
      status: hasSharedStatus
         ? draft.status
         : (defaultStatuses.find((item) => item.id === 'to-do') ?? draft.status),
      labels: draft.labels.filter((label) => {
         const labelTeamId = (label as { teamId?: string | null }).teamId;
         return !labelTeamId || labelTeamId === teamId;
      }),
   };
}
