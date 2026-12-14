export interface CycleWindow {
  id: string;
  startDate: Date;
  /** Last day of the cycle (inclusive). */
  endDate: Date;
}

export interface AutoAddCycles {
  current?: CycleWindow;
  next?: CycleWindow;
}

export interface CycleAutoAddRules {
  /** "Active issues & due date": unstarted, started, and due-date-matched open issues. */
  activeIssues: boolean;
  /** "Completed issues". */
  completedIssues: boolean;
}

export interface AutoAddIssue {
  cycleId: string;
  statusCategory: string;
  dueDate?: Date | null;
}

const ACTIVE_CATEGORIES = new Set(['unstarted', 'started']);

/**
 * Which cycle an issue without a cycle is auto-added to, if any.
 * Active work goes to the current cycle, or the next one during a cooldown.
 * Backlog issues join when their due date falls inside that cycle; triage and
 * canceled issues never do. Completed issues also go to the current cycle, or
 * the next one during a cooldown, as Linear's team cycle settings state (its
 * older docs attributed them to the previous cycle).
 */
export function autoAddCycleId(
  issue: AutoAddIssue,
  cycles: AutoAddCycles,
  rules: CycleAutoAddRules,
): string | undefined {
  if (issue.cycleId) return undefined;

  const target = cycles.current ?? cycles.next;
  if (issue.statusCategory === 'completed') {
    return rules.completedIssues ? target?.id : undefined;
  }

  if (!rules.activeIssues || !target) return undefined;
  if (ACTIVE_CATEGORIES.has(issue.statusCategory)) return target.id;
  if (issue.statusCategory === 'backlog' && issue.dueDate) {
    const due = issue.dueDate.getTime();
    if (due >= target.startDate.getTime() && due <= target.endDate.getTime()) {
      return target.id;
    }
  }
  return undefined;
}
