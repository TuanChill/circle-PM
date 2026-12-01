export interface ProjectMilestoneProgressInput {
  readonly id: string;
  readonly name: string;
  readonly completed: boolean;
}

export interface ProjectMilestoneIssueProgressInput {
  readonly milestone?: string | null;
  readonly statusCategory: string;
}

export interface ProjectMilestoneSignal {
  readonly progress: number;
  readonly isFocused: boolean;
}

/**
 * Derive milestone progress and focus from the ordered project milestones.
 * The weighting is inferred from Linear's documented behavior: started issues
 * contribute progress, and completed issues contribute more.
 */
export function calculateProjectMilestoneSignals(
  milestones: readonly ProjectMilestoneProgressInput[],
  issues: readonly ProjectMilestoneIssueProgressInput[],
): ReadonlyMap<string, ProjectMilestoneSignal> {
  const focusId = milestones.find((milestone) => !milestone.completed)?.id;
  const statsByName = new Map(
    milestones.map((milestone) => [milestone.name, { issueCount: 0, points: 0 }]),
  );

  for (const issue of issues) {
    if (!issue.milestone || issue.statusCategory === 'canceled') continue;
    const stats = statsByName.get(issue.milestone);
    if (!stats) continue;

    stats.issueCount += 1;
    if (issue.statusCategory === 'started') stats.points += 0.5;
    if (issue.statusCategory === 'completed') stats.points += 1;
  }

  return new Map(
    milestones.map((milestone) => {
      const stats = statsByName.get(milestone.name);
      const progress =
        stats && stats.issueCount > 0
          ? Math.round((stats.points / stats.issueCount) * 100)
          : 0;
      return [milestone.id, { progress, isFocused: milestone.id === focusId }];
    }),
  );
}
