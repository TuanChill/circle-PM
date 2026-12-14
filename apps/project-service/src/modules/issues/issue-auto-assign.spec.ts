import { resolveCreateAssignee, resolveStartAssignee } from './issue-auto-assign';

const on = { autoAssignOnCreate: true, autoAssignOnStart: true };
const off = { autoAssignOnCreate: false, autoAssignOnStart: false };

describe('issue auto-assign preferences', () => {
  it('assigns new issues to the creator only when enabled and no assignee was chosen', () => {
    expect(resolveCreateAssignee(undefined, 'me', on)).toBe('me');
    expect(resolveCreateAssignee(undefined, 'me', off)).toBeUndefined();
    expect(resolveCreateAssignee('other', 'me', on)).toBe('other');
    expect(resolveCreateAssignee(null, 'me', on)).toBeNull();
  });

  const base = {
    requestedAssigneeId: undefined,
    currentAssigneeId: null,
    previousCategory: 'unstarted',
    nextCategory: 'started',
    actorId: 'me',
    preferences: on,
  };

  it('assigns the mover when an unassigned issue enters a started status', () => {
    expect(resolveStartAssignee(base)).toBe('me');
  });

  it('leaves assigned issues, explicit assignments, and non-start moves alone', () => {
    expect(resolveStartAssignee({ ...base, preferences: off })).toBeUndefined();
    expect(resolveStartAssignee({ ...base, currentAssigneeId: 'other' })).toBeUndefined();
    expect(resolveStartAssignee({ ...base, requestedAssigneeId: null })).toBeUndefined();
    expect(resolveStartAssignee({ ...base, nextCategory: 'completed' })).toBeUndefined();
    expect(
      resolveStartAssignee({ ...base, previousCategory: 'started' }),
    ).toBeUndefined();
  });
});
