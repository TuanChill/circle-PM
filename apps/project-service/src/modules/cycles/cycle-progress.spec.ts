import { deriveCycleProgress } from './cycle-progress';

describe('deriveCycleProgress', () => {
  it('counts persisted issue status categories', () => {
    expect(
      deriveCycleProgress([
        { statusCategory: 'completed' },
        { statusCategory: 'started' },
        { statusCategory: 'unstarted' },
      ]),
    ).toEqual({ scope: 3, started: 1, completed: 1, successRate: 42 });
  });

  it('counts started work as a quarter done toward cycle success', () => {
    const issues = [
      ...Array.from({ length: 5 }, () => ({ statusCategory: 'completed' })),
      ...Array.from({ length: 4 }, () => ({ statusCategory: 'started' })),
      { statusCategory: 'unstarted' },
    ];
    expect(deriveCycleProgress(issues).successRate).toBe(60);
  });

  it('measures scope in estimate points when the team uses estimates', () => {
    const settings = {
      enabled: true,
      scale: 'fibonacci' as const,
      extended: false,
      allowZero: false,
      unestimatedAsOne: true,
    };
    expect(
      deriveCycleProgress(
        [
          { statusCategory: 'completed', estimate: 5 },
          { statusCategory: 'started', estimate: 3 },
          { statusCategory: 'unstarted', estimate: null },
        ],
        settings,
      ),
    ).toEqual({ scope: 9, started: 3, completed: 5, successRate: 64 });
  });

  it('counts issues when estimates are disabled even if issues carry estimates', () => {
    expect(
      deriveCycleProgress([{ statusCategory: 'completed', estimate: 8 }], {
        enabled: false,
        scale: 'fibonacci',
        extended: false,
        allowZero: false,
        unestimatedAsOne: true,
      }),
    ).toEqual({ scope: 1, started: 0, completed: 1, successRate: 100 });
  });

  it('does not use stored seed counters for an empty cycle', () => {
    expect(deriveCycleProgress([])).toEqual({
      scope: 0,
      started: 0,
      completed: 0,
      successRate: 0,
    });
  });
});
