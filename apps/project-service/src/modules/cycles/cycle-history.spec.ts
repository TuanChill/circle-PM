import { calculateIdealProgress, mergeCycleBurnup } from './cycle-history';

describe('cycle history', () => {
  it('calculates the ideal line between the cycle dates', () => {
    expect(
      calculateIdealProgress(
        new Date('2026-09-01T00:00:00.000Z'),
        new Date('2026-09-11T00:00:00.000Z'),
        new Date('2026-09-06T00:00:00.000Z'),
        20,
      ),
    ).toBe(10);
    expect(
      calculateIdealProgress(
        new Date('2026-09-01T00:00:00.000Z'),
        new Date('2026-09-11T00:00:00.000Z'),
        new Date('2026-08-31T00:00:00.000Z'),
        20,
      ),
    ).toBe(0);
  });

  it('keeps the ideal line flat over weekends', () => {
    const start = new Date('2026-11-30T00:00:00.000Z'); // Monday
    const end = new Date('2026-12-14T00:00:00.000Z'); // two weeks, 10 workdays
    const at = (day: string) =>
      calculateIdealProgress(start, end, new Date(`${day}T00:00:00.000Z`), 10);
    expect(at('2026-12-05')).toBe(5); // Saturday: Mon–Fri done
    expect(at('2026-12-06')).toBe(5); // Sunday: still flat
    expect(at('2026-12-07')).toBe(5); // Monday start of day
    expect(at('2026-12-08')).toBe(6);
    expect(at('2026-12-14')).toBe(10);
  });

  it('falls back to calendar days for a cycle with no workdays', () => {
    expect(
      calculateIdealProgress(
        new Date('2026-12-05T00:00:00.000Z'),
        new Date('2026-12-07T00:00:00.000Z'),
        new Date('2026-12-06T00:00:00.000Z'),
        4,
      ),
    ).toBe(2);
  });

  it('replaces a legacy point when a persisted snapshot has the same day', () => {
    expect(
      mergeCycleBurnup(
        [{ date: '2026-09-05', scope: 2, started: 1, completed: 0, ideal: 1 }],
        [
          { date: '2026-09-05', scope: 3, started: 2, completed: 1, ideal: 1.5 },
          { date: '2026-09-06', scope: 3, started: 2, completed: 1, ideal: 1.8 },
        ],
      ),
    ).toEqual([
      { date: '2026-09-05', scope: 3, started: 2, completed: 1, ideal: 1.5 },
      { date: '2026-09-06', scope: 3, started: 2, completed: 1, ideal: 1.8 },
    ]);
  });
});
