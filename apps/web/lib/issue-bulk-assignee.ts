import type { Member } from '@/services/members.service';

/**
 * Return workspace members for a fully scoped selection. Circle teams are workspace-visible,
 * so assignment is workspace-scoped rather than restricted to team-membership rows.
 */
export function getBulkIssueAssigneeOptions(
   teamIds: Array<string | undefined>,
   members: Member[]
): Member[] {
   if (teamIds.length === 0 || teamIds.some((teamId) => !teamId)) return [];
   return members;
}
