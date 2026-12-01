export function canAssignIssueToMember(input: {
  memberExists: boolean;
  teamExists: boolean;
  workspaceMembershipExists: boolean;
}) {
  return Boolean(
    input.memberExists && input.teamExists && input.workspaceMembershipExists,
  );
}
