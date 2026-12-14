import { estimateEffort, type IssueEstimateSettings } from '../issues/issue-estimates';

export interface CycleProgressIssue {
  statusCategory: string;
  estimate?: number | null;
}

/** Started work counts as a quarter done toward cycle success, as in Linear. */
const STARTED_SUCCESS_WEIGHT = 0.25;

/**
 * Derive cycle scope, started, completed, and success from its issues.
 * Teams with estimates enabled measure work in estimate points (unestimated
 * issues use the team default); other teams count issues.
 */
export function deriveCycleProgress(
  issues: CycleProgressIssue[],
  estimateSettings?: IssueEstimateSettings,
) {
  const weightOf = (issue: CycleProgressIssue) =>
    estimateSettings?.enabled ? estimateEffort(issue.estimate, estimateSettings) : 1;
  const sum = (category?: string) =>
    issues
      .filter((issue) => category === undefined || issue.statusCategory === category)
      .reduce((total, issue) => total + weightOf(issue), 0);

  const scope = sum();
  const started = sum('started');
  const completed = sum('completed');
  return {
    scope,
    started,
    completed,
    successRate:
      scope > 0
        ? Math.round(((completed + started * STARTED_SUCCESS_WEIGHT) / scope) * 100)
        : 0,
  };
}
