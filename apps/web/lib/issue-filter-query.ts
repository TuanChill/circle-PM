import type { FiltersState } from '@/components/data-table-filter/core/types';

/** Serialize the URL-backed issue filters for the scoped issue-list API. */
export function serializeIssueFilters(filters: FiltersState): string | undefined {
   return filters.length > 0 ? JSON.stringify(filters) : undefined;
}

/** Build a project issue URL with the selected milestone as a quick filter. */
export function buildMilestoneQuickFilterHref(
   orgId: string,
   projectId: string,
   milestoneName: string
): string {
   const filters: FiltersState = [
      { columnId: 'milestone', type: 'option', operator: 'is', values: [milestoneName] },
   ];
   const query = new URLSearchParams({ filters: JSON.stringify(filters) });
   return `/${encodeURIComponent(orgId)}/project/${encodeURIComponent(projectId)}/issues?${query.toString()}`;
}
