import { autoAddCycleId } from './cycle-auto-add';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const current = {
  id: 'current',
  startDate: day('2026-11-30'),
  endDate: day('2026-12-13'),
};
const next = { id: 'next', startDate: day('2026-12-14'), endDate: day('2026-12-27') };
const both = { activeIssues: true, completedIssues: true };
const issue = (
  statusCategory: string,
  extra: Partial<{ cycleId: string; dueDate: Date }> = {},
) => ({
  cycleId: '',
  statusCategory,
  ...extra,
});

describe('autoAddCycleId', () => {
  it('adds unstarted and started issues to the current cycle when active issues is on', () => {
    const cycles = { current, next };
    expect(autoAddCycleId(issue('unstarted'), cycles, both)).toBe('current');
    expect(autoAddCycleId(issue('started'), cycles, both)).toBe('current');
    expect(
      autoAddCycleId(issue('started'), cycles, {
        activeIssues: false,
        completedIssues: true,
      }),
    ).toBeUndefined();
  });

  it('adds open issues whose due date falls in the target cycle', () => {
    const cycles = { current, next };
    expect(
      autoAddCycleId(issue('backlog', { dueDate: day('2026-12-13') }), cycles, both),
    ).toBe('current');
    expect(
      autoAddCycleId(issue('backlog', { dueDate: day('2026-12-20') }), cycles, both),
    ).toBeUndefined();
    expect(autoAddCycleId(issue('backlog'), cycles, both)).toBeUndefined();
    expect(
      autoAddCycleId(issue('triage', { dueDate: day('2026-12-01') }), cycles, both),
    ).toBeUndefined();
    expect(
      autoAddCycleId(issue('canceled', { dueDate: day('2026-12-01') }), cycles, both),
    ).toBeUndefined();
  });

  it('uses the next cycle for active work during a cooldown', () => {
    const cycles = { next };
    expect(autoAddCycleId(issue('unstarted'), cycles, both)).toBe('next');
    expect(
      autoAddCycleId(issue('backlog', { dueDate: day('2026-12-20') }), cycles, both),
    ).toBe('next');
  });

  it('adds completed issues to the current cycle, or the next one during a cooldown', () => {
    expect(autoAddCycleId(issue('completed'), { current, next }, both)).toBe('current');
    expect(autoAddCycleId(issue('completed'), { next }, both)).toBe('next');
    expect(
      autoAddCycleId(
        issue('completed'),
        { current },
        { activeIssues: true, completedIssues: false },
      ),
    ).toBeUndefined();
  });

  it('never moves an issue that already has a cycle', () => {
    expect(
      autoAddCycleId(issue('started', { cycleId: 'other' }), { current }, both),
    ).toBeUndefined();
  });
});
