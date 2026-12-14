import type { CycleHistory } from '../../data-access';

export interface CycleBurnupPoint {
  date: string;
  scope: number;
  started: number;
  completed: number;
  ideal: number;
}

export function toCycleBurnupPoint(snapshot: CycleHistory): CycleBurnupPoint {
  return {
    date: snapshot.recordedOn.toISOString().slice(0, 10),
    scope: snapshot.scope,
    started: snapshot.started,
    completed: snapshot.completed,
    ideal: snapshot.ideal,
  };
}

const DAY_MS = 86_400_000;

/** Weekdays (Mon–Fri) in the half-open UTC day range [from, to). */
function countWorkdays(from: Date, to: Date): number {
  let count = 0;
  for (let time = from.getTime(); time < to.getTime(); time += DAY_MS) {
    const weekday = new Date(time).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

/**
 * Target line: the scope spread evenly over the cycle's workdays, so it stays
 * flat over weekends. A cycle without workdays falls back to calendar days.
 */
export function calculateIdealProgress(
  startDate: Date,
  endDate: Date,
  recordedOn: Date,
  scope: number,
): number {
  const duration = endDate.getTime() - startDate.getTime();
  if (duration <= 0) return scope;
  const clamped = new Date(
    Math.max(startDate.getTime(), Math.min(endDate.getTime(), recordedOn.getTime())),
  );
  const totalWorkdays = countWorkdays(startDate, endDate);
  const fraction =
    totalWorkdays > 0
      ? countWorkdays(startDate, clamped) / totalWorkdays
      : (clamped.getTime() - startDate.getTime()) / duration;
  return Math.round(scope * fraction * 100) / 100;
}

export function mergeCycleBurnup(
  persisted: CycleBurnupPoint[],
  snapshots: CycleBurnupPoint[],
): CycleBurnupPoint[] {
  const byDate = new Map(persisted.map((point) => [point.date, point]));
  for (const point of snapshots) byDate.set(point.date, point);
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
