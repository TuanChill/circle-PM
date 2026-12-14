import type { Issue } from '@/mock-data/issues';

/** Issue orderings offered by the Display menu (Linear: Manual, Title, Status, Priority, Assignee, Estimate, Updated, Created, Due date, Time in status). */
export type IssueOrderingKey =
   | 'manual'
   | 'priority'
   | 'title'
   | 'status'
   | 'assignee'
   | 'estimate'
   | 'created'
   | 'updated'
   | 'time-in-status'
   | 'due-date';

const PRIORITY_ORDER: Record<string, number> = {
   'urgent': 0,
   'high': 1,
   'medium': 2,
   'low': 3,
   'no-priority': 4,
};
const STATUS_CATEGORY_ORDER = [
   'triage',
   'backlog',
   'unstarted',
   'started',
   'completed',
   'canceled',
];

function categoryRank(issue: Issue) {
   const index = STATUS_CATEGORY_ORDER.indexOf(issue.status.category);
   return index < 0 ? STATUS_CATEGORY_ORDER.length : index;
}

/** Missing values sort last in either direction, so empty fields never lead a list. */
function compareOptional<T>(a: T | undefined, b: T | undefined, compare: (x: T, y: T) => number) {
   if (a === undefined && b === undefined) return 0;
   if (a === undefined) return 1;
   if (b === undefined) return -1;
   return compare(a, b);
}

const timeOf = (iso?: string) => {
   const time = iso ? Date.parse(iso) : NaN;
   return Number.isFinite(time) ? time : undefined;
};

const comparators: Record<IssueOrderingKey, (a: Issue, b: Issue) => number> = {
   'manual': (a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0),
   'priority': (a, b) =>
      (PRIORITY_ORDER[a.priority.id] ?? 99) - (PRIORITY_ORDER[b.priority.id] ?? 99),
   'title': (a, b) => a.title.localeCompare(b.title),
   'status': (a, b) =>
      categoryRank(a) - categoryRank(b) || a.status.name.localeCompare(b.status.name),
   'assignee': (a, b) =>
      compareOptional(a.assignee?.name, b.assignee?.name, (x, y) => x.localeCompare(y)),
   'estimate': (a, b) =>
      compareOptional(a.estimate ?? undefined, b.estimate ?? undefined, (x, y) => x - y),
   'created': (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
   'updated': (a, b) => compareOptional(timeOf(a.updatedAt), timeOf(b.updatedAt), (x, y) => x - y),
   // Shorter time in status first: a later status entry means less time spent there.
   'time-in-status': (a, b) =>
      compareOptional(timeOf(a.statusChangedAt), timeOf(b.statusChangedAt), (x, y) => y - x),
   'due-date': (a, b) => compareOptional(a.dueDate, b.dueDate, (x, y) => x.localeCompare(y)),
};

const isMissing: Partial<Record<IssueOrderingKey, (issue: Issue) => boolean>> = {
   'assignee': (issue) => !issue.assignee,
   'estimate': (issue) => issue.estimate == null,
   'due-date': (issue) => !issue.dueDate,
   'updated': (issue) => timeOf(issue.updatedAt) === undefined,
   'time-in-status': (issue) => timeOf(issue.statusChangedAt) === undefined,
};

/**
 * Sorts by the chosen ordering. `desc` reverses the comparison, but issues
 * missing the sorted value stay at the end in either direction.
 */
export function sortIssues(
   issues: Issue[],
   ordering: string,
   direction: 'asc' | 'desc' = 'asc'
): Issue[] {
   const key: IssueOrderingKey =
      ordering in comparators ? (ordering as IssueOrderingKey) : 'priority';
   const compare = comparators[key];
   const missing = isMissing[key];
   return [...issues].sort((a, b) => {
      const result = compare(a, b);
      if (direction === 'asc') return result;
      if (missing && (missing(a) || missing(b))) return result;
      return -result;
   });
}

export function sortIssuesByPriority(issues: Issue[]): Issue[] {
   return sortIssues(issues, 'priority');
}
