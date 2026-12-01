import type { Status } from '@/lib/workflow-status';

/** Return statuses only when every selected issue belongs to the same known team. */
export function getBulkIssueStatusOptions(
   selectedTeamIds: Array<string | undefined>,
   statuses: Status[]
): Status[] {
   if (selectedTeamIds.length === 0 || selectedTeamIds.some((teamId) => !teamId)) return [];

   const teamIds = new Set(selectedTeamIds);
   if (teamIds.size !== 1) return [];

   const [teamId] = teamIds;
   return statuses.filter((status) => status.teamId === teamId);
}
