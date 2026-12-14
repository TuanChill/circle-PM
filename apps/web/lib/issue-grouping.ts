import type { Issue } from '@/mock-data/issues';

export function groupIssuesByStatus(issues: Issue[]): Record<string, Issue[]> {
   return issues.reduce<Record<string, Issue[]>>((acc, issue) => {
      const statusId = issue.status.id;
      (acc[statusId] ??= []).push(issue);
      return acc;
   }, {});
}

/** Groupings computed purely from issue fields (no catalog lookups). */
export type DerivedIssueGrouping = 'label' | 'status-type' | 'parent';

export interface IssueBucket {
   id: string;
   name: string;
   color: string;
   issues: Issue[];
   /** Issues in this group before the filter bar is applied. */
   total: number;
}

const NEUTRAL = '#8f9299';
const STATUS_TYPES = [
   { id: 'triage', name: 'Triage' },
   { id: 'backlog', name: 'Backlog' },
   { id: 'unstarted', name: 'Unstarted' },
   { id: 'started', name: 'Started' },
   { id: 'completed', name: 'Completed' },
   { id: 'canceled', name: 'Canceled' },
];

interface KeyRef {
   id: string;
   name: string;
   color: string;
}

function keysOf(issue: Issue, grouping: DerivedIssueGrouping, byId: Map<string, Issue>): KeyRef[] {
   if (grouping === 'label') {
      return issue.labels.length > 0
         ? issue.labels.map((label) => ({ id: label.id, name: label.name, color: label.color }))
         : [{ id: 'no-label', name: 'No label', color: NEUTRAL }];
   }
   if (grouping === 'status-type') {
      const type = STATUS_TYPES.find((entry) => entry.id === issue.status.category);
      return [
         { id: issue.status.category, name: type?.name ?? issue.status.category, color: NEUTRAL },
      ];
   }
   const parent = issue.parentIssueId ? byId.get(issue.parentIssueId) : undefined;
   if (!issue.parentIssueId) return [{ id: 'no-parent', name: 'No parent issue', color: NEUTRAL }];
   return [
      {
         id: issue.parentIssueId,
         name: parent ? `${parent.identifier} ${parent.title}` : 'Parent issue not in view',
         color: NEUTRAL,
      },
   ];
}

const TRAILING = new Set(['no-label', 'no-parent']);

/**
 * Buckets issues for label (multi-valued), status-type, and parent-issue
 * groupings. Groups come from the unfiltered scope so filtered-out groups keep
 * their totals; "No …" groups sort last.
 */
export function bucketIssues(
   scope: Issue[],
   visible: Issue[],
   grouping: DerivedIssueGrouping
): IssueBucket[] {
   const byId = new Map(scope.map((issue) => [issue.id, issue]));
   const buckets = new Map<string, IssueBucket>();
   const add = (issue: Issue, field: 'issues' | 'total') => {
      for (const key of keysOf(issue, grouping, byId)) {
         const bucket = buckets.get(key.id) ?? { ...key, issues: [], total: 0 };
         if (field === 'issues') bucket.issues.push(issue);
         else bucket.total += 1;
         buckets.set(key.id, bucket);
      }
   };
   scope.forEach((issue) => add(issue, 'total'));
   visible.forEach((issue) => add(issue, 'issues'));

   const order = (bucket: IssueBucket) =>
      grouping === 'status-type'
         ? STATUS_TYPES.findIndex((entry) => entry.id === bucket.id)
         : TRAILING.has(bucket.id)
           ? Number.MAX_SAFE_INTEGER
           : 0;
   return [...buckets.values()].sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

export interface CycleRef {
   id: string;
   number: number;
   name: string;
   startDate: string;
}

/**
 * Buckets issues by cycle in chronological order (start date, then number),
 * with "No cycle" last. A cycle missing from the catalog keeps its own group.
 */
export function bucketIssuesByCycle(
   scope: Issue[],
   visible: Issue[],
   cycles: CycleRef[]
): IssueBucket[] {
   const catalog = new Map(cycles.map((cycle) => [cycle.id, cycle]));
   const buckets = new Map<string, IssueBucket>();
   const bucketFor = (issue: Issue) => {
      const id = issue.cycleId || 'no-cycle';
      const cycle = catalog.get(id);
      const name = !issue.cycleId
         ? 'No cycle'
         : cycle
           ? cycle.name || `Cycle ${cycle.number}`
           : 'Unknown cycle';
      const bucket = buckets.get(id) ?? { id, name, color: NEUTRAL, issues: [], total: 0 };
      buckets.set(id, bucket);
      return bucket;
   };
   scope.forEach((issue) => (bucketFor(issue).total += 1));
   visible.forEach((issue) => bucketFor(issue).issues.push(issue));

   const rank = (bucket: IssueBucket): [number, string, number] => {
      if (bucket.id === 'no-cycle') return [2, '', 0];
      const cycle = catalog.get(bucket.id);
      return cycle ? [0, cycle.startDate, cycle.number] : [1, bucket.id, 0];
   };
   return [...buckets.values()].sort((a, b) => {
      const [groupA, dateA, numberA] = rank(a);
      const [groupB, dateB, numberB] = rank(b);
      return groupA - groupB || dateA.localeCompare(dateB) || numberA - numberB;
   });
}
