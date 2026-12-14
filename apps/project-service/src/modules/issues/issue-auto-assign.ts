/** Personal automation preferences that can assign issues to the acting member. */
export interface AutoAssignPreferences {
  autoAssignOnCreate: boolean;
  autoAssignOnStart: boolean;
}

/**
 * New issue: when the creator enabled "auto-assign to self" and did not pick an
 * assignee (undefined), the creator becomes the assignee. An explicit `null`
 * (unassigned) is respected.
 */
export function resolveCreateAssignee(
  requestedAssigneeId: string | null | undefined,
  actorId: string,
  preferences: AutoAssignPreferences,
): string | null | undefined {
  if (requestedAssigneeId !== undefined) return requestedAssigneeId;
  return preferences.autoAssignOnCreate ? actorId : undefined;
}

/**
 * Status change: when an unassigned issue moves from a non-started status into
 * a started one and the update does not set an assignee itself, the mover is
 * assigned if they enabled that preference. Returns the assignee to apply, or
 * undefined to leave the update unchanged.
 */
export function resolveStartAssignee(input: {
  requestedAssigneeId: string | null | undefined;
  currentAssigneeId: string | null | undefined;
  previousCategory: string | undefined;
  nextCategory: string | undefined;
  actorId: string;
  preferences: AutoAssignPreferences;
}): string | undefined {
  if (!input.preferences.autoAssignOnStart) return undefined;
  if (input.requestedAssigneeId !== undefined || input.currentAssigneeId)
    return undefined;
  if (input.nextCategory !== 'started' || input.previousCategory === 'started')
    return undefined;
  return input.actorId;
}
