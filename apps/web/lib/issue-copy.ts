import type { Issue } from '@/mock-data/issues';

/**
 * Builds the unsaved draft that "Make a copy" opens in the create-issue dialog.
 * Editable properties carry over and the title is suffixed with "(copy)";
 * identity, ordering, sub-issues, and per-member state are not copied.
 */
export function buildIssueCopyDraft(source: Issue): Issue {
   return {
      id: 'draft',
      identifier: '',
      title: `${source.title} (copy)`,
      description: source.description,
      status: source.status,
      assignee: source.assignee,
      priority: source.priority,
      estimate: source.estimate ?? null,
      estimateSettings: source.estimateSettings,
      labels: [...source.labels],
      createdAt: new Date().toISOString(),
      cycleId: source.cycleId,
      teamId: source.teamId,
      project: source.project,
      projectId: source.projectId,
      parentIssueId: source.parentIssueId,
      subissues: [],
      rank: '',
      dueDate: source.dueDate,
      milestone: source.milestone,
   };
}
