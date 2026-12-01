import type { ProjectMilestone } from '../mock-data/project-details';

export interface ProjectMilestoneMarkerGroup {
   key: string;
   position: number;
   milestones: ProjectMilestone[];
}

export function projectMilestoneTimelineDate(
   milestone: Pick<ProjectMilestone, 'targetDate' | 'completedAt'>
): string | undefined {
   return milestone.targetDate || milestone.completedAt || undefined;
}

/** Group nearby dated milestones so overlapping timeline markers remain selectable. */
export function groupProjectMilestoneMarkers(
   milestones: readonly ProjectMilestone[],
   positionForDate: (date: string) => number,
   maximumGroupDistance = 16
): ProjectMilestoneMarkerGroup[] {
   const positioned = milestones.flatMap((milestone) => {
      const date = projectMilestoneTimelineDate(milestone);
      if (!date) return [];
      const position = positionForDate(date);
      return Number.isFinite(position) ? [{ milestone, position }] : [];
   });

   positioned.sort(
      (left, right) =>
         left.position - right.position || left.milestone.id.localeCompare(right.milestone.id)
   );

   const groups: ProjectMilestoneMarkerGroup[] = [];
   for (const item of positioned) {
      const current = groups.at(-1);
      const lastPosition = current
         ? positionForDate(
              projectMilestoneTimelineDate(current.milestones[current.milestones.length - 1])!
           )
         : undefined;
      if (
         current &&
         lastPosition !== undefined &&
         item.position - lastPosition <= maximumGroupDistance
      ) {
         current.position =
            (current.position * current.milestones.length + item.position) /
            (current.milestones.length + 1);
         current.milestones.push(item.milestone);
         continue;
      }

      groups.push({
         key: item.milestone.id,
         position: item.position,
         milestones: [item.milestone],
      });
   }

   return groups;
}
