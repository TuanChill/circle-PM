import { addCalendarDays } from './cycle-settings';

export interface DatedCycle {
  id: string;
  status: string;
  startDate: Date;
  /** Last day of the cycle (inclusive). */
  endDate: Date;
}

export type CycleDateChangePlan =
  | { error: string }
  | { following: { id: string; startDate: Date } | undefined };

/**
 * Validate a cycle date change against Linear's rules: completed cycles keep
 * their dates; a cycle may not start before the previous one ends; shortening
 * leaves a paused gap; extending into the following cycle shortens it (keeping
 * the cooldown), but never removes it.
 */
export function planCycleDateChange(
  cycle: DatedCycle,
  startDate: Date,
  endDate: Date,
  teamCycles: DatedCycle[],
  cooldownDays: number,
): CycleDateChangePlan {
  const datesChanged =
    startDate.getTime() !== cycle.startDate.getTime() ||
    endDate.getTime() !== cycle.endDate.getTime();
  if (cycle.status === 'completed' && datesChanged) {
    return { error: 'Completed cycle dates cannot be changed' };
  }
  if (endDate < startDate) {
    return { error: 'Cycle end date must be on or after its start date' };
  }

  const others = teamCycles
    .filter((other) => other.id !== cycle.id)
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  const previous = others.filter((other) => other.startDate < cycle.startDate).pop();
  const following = others.find((other) => other.startDate > cycle.startDate);

  if (previous && startDate <= previous.endDate) {
    return { error: 'Cycle cannot start before the previous cycle ends' };
  }
  if (!following || endDate < following.startDate) return { following: undefined };

  const followingStart = addCalendarDays(endDate, cooldownDays + 1);
  if (followingStart > following.endDate) {
    return { error: 'Extending this cycle would remove the following cycle' };
  }
  return { following: { id: following.id, startDate: followingStart } };
}
