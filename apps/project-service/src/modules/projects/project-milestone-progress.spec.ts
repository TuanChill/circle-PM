import { calculateProjectMilestoneSignals } from './project-milestone-progress';

describe('calculateProjectMilestoneSignals', () => {
  const milestones = [
    { id: 'milestone-alpha', name: 'Alpha', completed: false },
    { id: 'milestone-beta', name: 'Beta', completed: true },
    { id: 'milestone-empty', name: 'Empty', completed: false },
  ];

  it('weights started issues, counts completed issues fully, and excludes canceled issues', () => {
    const signals = calculateProjectMilestoneSignals(milestones, [
      { milestone: 'Alpha', statusCategory: 'unstarted' },
      { milestone: 'Alpha', statusCategory: 'started' },
      { milestone: 'Alpha', statusCategory: 'completed' },
      { milestone: 'Alpha', statusCategory: 'canceled' },
      { milestone: 'Unknown', statusCategory: 'completed' },
    ]);

    expect(signals.get('milestone-alpha')).toEqual({
      progress: 50,
      isFocused: true,
    });
    expect(signals.get('milestone-beta')).toEqual({
      progress: 0,
      isFocused: false,
    });
  });

  it('gives empty milestones zero progress and focuses the first incomplete milestone', () => {
    const signals = calculateProjectMilestoneSignals(milestones, []);

    expect(signals.get('milestone-alpha')).toEqual({ progress: 0, isFocused: true });
    expect(signals.get('milestone-beta')).toEqual({ progress: 0, isFocused: false });
    expect(signals.get('milestone-empty')).toEqual({ progress: 0, isFocused: false });
  });

  it('does not focus a milestone when all project milestones are complete', () => {
    const signals = calculateProjectMilestoneSignals(
      milestones.map((milestone) => ({ ...milestone, completed: true })),
      [],
    );

    expect([...signals.values()].every((signal) => !signal.isFocused)).toBe(true);
  });
});
