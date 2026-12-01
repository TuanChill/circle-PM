import { canAssignIssueToMember } from './assignee-scope';

describe('canAssignIssueToMember', () => {
  const valid = {
    memberExists: true,
    teamExists: true,
    workspaceMembershipExists: true,
  };

  it('allows any workspace member to be assigned on a workspace-visible team', () => {
    expect(canAssignIssueToMember(valid)).toBe(true);
    expect(canAssignIssueToMember({ ...valid, workspaceMembershipExists: false })).toBe(
      false,
    );
  });

  it('rejects missing members or teams', () => {
    expect(canAssignIssueToMember({ ...valid, memberExists: false })).toBe(false);
    expect(canAssignIssueToMember({ ...valid, teamExists: false })).toBe(false);
  });
});
