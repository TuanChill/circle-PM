import { planCycleDateChange } from './cycle-date-adjustment';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const cycle = (id: string, status: string, start: string, end: string) => ({
  id,
  status,
  startDate: day(start),
  endDate: day(end),
});
const previous = cycle('c1', 'completed', '2026-11-16', '2026-11-29');
const current = cycle('c2', 'current', '2026-11-30', '2026-12-13');
const next = cycle('c3', 'upcoming', '2026-12-14', '2026-12-27');
const later = cycle('c4', 'upcoming', '2026-12-28', '2027-01-10');
const team = [previous, current, next, later];

describe('planCycleDateChange', () => {
  it('rejects date changes on a completed cycle', () => {
    expect(
      planCycleDateChange(previous, day('2026-11-16'), day('2026-11-30'), team, 0),
    ).toEqual({ error: 'Completed cycle dates cannot be changed' });
  });

  it('leaves a paused gap before the next cycle when a cycle is shortened', () => {
    expect(
      planCycleDateChange(current, current.startDate, day('2026-12-10'), team, 0),
    ).toEqual({ following: undefined });
  });

  it('shortens the following cycle when a cycle is extended, keeping the cooldown', () => {
    expect(
      planCycleDateChange(current, current.startDate, day('2026-12-16'), team, 0),
    ).toEqual({ following: { id: 'c3', startDate: day('2026-12-17') } });
    expect(
      planCycleDateChange(current, current.startDate, day('2026-12-16'), team, 2),
    ).toEqual({ following: { id: 'c3', startDate: day('2026-12-19') } });
  });

  it('does not touch the following cycle when the extension stays clear of it', () => {
    const withGap = [current, cycle('c3', 'upcoming', '2026-12-20', '2027-01-02')];
    expect(
      planCycleDateChange(current, current.startDate, day('2026-12-16'), withGap, 0),
    ).toEqual({ following: undefined });
  });

  it('rejects an extension that would swallow the following cycle', () => {
    expect(
      planCycleDateChange(current, current.startDate, day('2026-12-27'), team, 0),
    ).toEqual({ error: 'Extending this cycle would remove the following cycle' });
  });

  it('rejects a start date that overlaps the previous cycle', () => {
    expect(planCycleDateChange(next, day('2026-12-13'), next.endDate, team, 0)).toEqual({
      error: 'Cycle cannot start before the previous cycle ends',
    });
  });

  it('rejects an end date before the start date', () => {
    expect(
      planCycleDateChange(next, day('2026-12-20'), day('2026-12-19'), team, 0),
    ).toEqual({
      error: 'Cycle end date must be on or after its start date',
    });
  });
});
