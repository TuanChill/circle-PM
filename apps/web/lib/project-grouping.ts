import type { Project } from '@/mock-data/projects';

/** Project list/board grouping keys; mirrors the groupings Linear's Projects display menu offers. */
export type ProjectGroupingKey =
   | 'none'
   | 'team'
   | 'lead'
   | 'member'
   | 'status'
   | 'status-type'
   | 'priority'
   | 'label'
   | 'health';

export interface ProjectGroupBucket {
   id: string;
   name: string;
   icon?: string;
   projects: Project[];
}

export interface TeamRef {
   id: string;
   name: string;
   icon?: string;
}

const PRIORITY_GROUPS = [
   { id: 'urgent', name: 'Urgent' },
   { id: 'high', name: 'High' },
   { id: 'medium', name: 'Medium' },
   { id: 'low', name: 'Low' },
   { id: 'no-priority', name: 'No priority' },
];
const STATUS_TYPE_GROUPS = [
   { id: 'backlog', name: 'Backlog' },
   { id: 'unstarted', name: 'Planned' },
   { id: 'started', name: 'In progress' },
   { id: 'completed', name: 'Completed' },
   { id: 'canceled', name: 'Canceled' },
];
const HEALTH_GROUPS = [
   { id: 'on-track', name: 'On track' },
   { id: 'at-risk', name: 'At risk' },
   { id: 'off-track', name: 'Off track' },
   { id: 'no-update', name: 'No update' },
];
const STATUS_CATEGORY_ORDER = STATUS_TYPE_GROUPS.map((group) => group.id);
const NONE_ID = '__none__';

interface KeyedValue {
   id: string;
   name: string;
}

/**
 * Buckets projects by a single key. Multi-valued keys (member, label) place a
 * project in every matching group; projects without a value fall into a
 * trailing "No …" group. Fixed catalogs keep their catalog order and include
 * empty groups only when `showEmpty` is set.
 */
export function groupProjects(
   projects: Project[],
   grouping: ProjectGroupingKey,
   options: { teams?: TeamRef[]; teamId?: string; showEmpty?: boolean } = {}
): ProjectGroupBucket[] {
   const { teams = [], teamId, showEmpty = false } = options;
   if (grouping === 'none') return [{ id: 'all', name: 'All projects', projects }];

   if (grouping === 'team') {
      const scoped = teamId ? teams.filter((team) => team.id === teamId) : teams;
      return withoutEmpty(
         scoped.map((team) => ({
            id: team.id,
            name: team.name,
            icon: team.icon,
            projects: projects.filter((project) =>
               teamId
                  ? project.teamId === team.id || project.teamIds?.includes(team.id) === true
                  : project.teamId === team.id
            ),
         })),
         showEmpty
      );
   }

   if (grouping === 'priority') {
      return fromCatalog(PRIORITY_GROUPS, projects, (p) => p.priority.id, showEmpty);
   }
   if (grouping === 'status-type') {
      return fromCatalog(STATUS_TYPE_GROUPS, projects, (p) => p.status.category, showEmpty);
   }
   if (grouping === 'health') {
      return fromCatalog(HEALTH_GROUPS, projects, (p) => p.health.id, showEmpty);
   }
   if (grouping === 'status') {
      const statuses = new Map<string, Project['status']>();
      for (const project of projects) statuses.set(project.status.id, project.status);
      const ordered = [...statuses.values()].sort(
         (a, b) =>
            rank(STATUS_CATEGORY_ORDER, a.category) - rank(STATUS_CATEGORY_ORDER, b.category) ||
            (a.position ?? 0) - (b.position ?? 0) ||
            a.name.localeCompare(b.name)
      );
      return ordered.map((status) => ({
         id: status.id,
         name: status.name,
         projects: projects.filter((project) => project.status.id === status.id),
      }));
   }

   const valuesOf: (project: Project) => KeyedValue[] =
      grouping === 'lead'
         ? (project) => (project.lead ? [project.lead] : [])
         : grouping === 'member'
           ? (project) => project.members ?? []
           : (project) => project.labels;
   const emptyName =
      grouping === 'lead' ? 'No lead' : grouping === 'member' ? 'No members' : 'No label';
   return fromValues(projects, valuesOf, emptyName);
}

function rank(order: string[], value: string) {
   const index = order.indexOf(value);
   return index < 0 ? order.length : index;
}

function withoutEmpty(groups: ProjectGroupBucket[], showEmpty: boolean) {
   return showEmpty ? groups : groups.filter((group) => group.projects.length > 0);
}

function fromCatalog(
   catalog: KeyedValue[],
   projects: Project[],
   keyOf: (project: Project) => string,
   showEmpty: boolean
): ProjectGroupBucket[] {
   return withoutEmpty(
      catalog.map((entry) => ({
         id: entry.id,
         name: entry.name,
         projects: projects.filter((project) => keyOf(project) === entry.id),
      })),
      showEmpty
   );
}

function fromValues(
   projects: Project[],
   valuesOf: (project: Project) => KeyedValue[],
   emptyName: string
): ProjectGroupBucket[] {
   const groups = new Map<string, ProjectGroupBucket>();
   const ungrouped: Project[] = [];
   for (const project of projects) {
      const values = valuesOf(project);
      if (values.length === 0) ungrouped.push(project);
      for (const value of values) {
         const group = groups.get(value.id) ?? { id: value.id, name: value.name, projects: [] };
         if (!group.projects.includes(project)) group.projects.push(project);
         groups.set(value.id, group);
      }
   }
   const ordered = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
   if (ungrouped.length > 0) ordered.push({ id: NONE_ID, name: emptyName, projects: ungrouped });
   return ordered;
}
