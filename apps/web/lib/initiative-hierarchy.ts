import type { Initiative } from '@/services/initiatives.service';

export interface InitiativeTreeRow {
   key: string;
   initiative: Initiative;
   depth: number;
   isContextOnly: boolean;
   hasVisibleChildren: boolean;
   isCollapsed: boolean;
}

/** Preserve filtered descendants in context while rendering a multi-parent tree. */
export function flattenInitiativeHierarchy(
   initiatives: Initiative[],
   matchingInitiativeIds: readonly string[],
   collapsedInitiativeIds: ReadonlySet<string> = new Set()
): InitiativeTreeRow[] {
   const byId = new Map(initiatives.map((initiative) => [initiative.id, initiative]));
   const matches = new Set(matchingInitiativeIds.filter((id) => byId.has(id)));
   const included = new Set(matches);
   const contextOnly = new Set<string>();

   for (const initiativeId of matches) {
      const pending = [...(byId.get(initiativeId)?.parentInitiativeIds ?? [])];
      const visitedParents = new Set<string>();
      while (pending.length > 0) {
         const parentId = pending.pop()!;
         const parent = byId.get(parentId);
         if (!parent || visitedParents.has(parentId)) continue;
         visitedParents.add(parentId);
         included.add(parentId);
         if (!matches.has(parentId)) contextOnly.add(parentId);
         pending.push(...(parent.parentInitiativeIds ?? []));
      }
   }

   const children = new Map<string, string[]>();
   for (const initiative of initiatives) {
      if (!included.has(initiative.id)) continue;
      for (const parentId of initiative.parentInitiativeIds ?? []) {
         if (!included.has(parentId)) continue;
         const siblingIds = children.get(parentId) ?? [];
         siblingIds.push(initiative.id);
         children.set(parentId, siblingIds);
      }
   }

   const roots = initiatives
      .filter(
         (initiative) =>
            included.has(initiative.id) &&
            !(initiative.parentInitiativeIds ?? []).some((parentId) => included.has(parentId))
      )
      .map((initiative) => initiative.id);
   const rows: InitiativeTreeRow[] = [];

   const visit = (id: string, depth: number, path: Set<string>) => {
      const initiative = byId.get(id);
      if (!initiative || path.has(id)) return;
      const nextPath = new Set(path).add(id);
      const childIds = children.get(id) ?? [];
      const isCollapsed = collapsedInitiativeIds.has(id) && !contextOnly.has(id);
      rows.push({
         key: [...path, id].join('/'),
         initiative,
         depth,
         isContextOnly: contextOnly.has(id),
         hasVisibleChildren: childIds.length > 0,
         isCollapsed,
      });
      if (isCollapsed) return;
      for (const childId of childIds) visit(childId, depth + 1, nextPath);
   };

   for (const rootId of roots) visit(rootId, 0, new Set());
   const visitedIds = new Set(rows.map((row) => row.initiative.id));
   for (const initiative of initiatives) {
      if (included.has(initiative.id) && !visitedIds.has(initiative.id)) {
         visit(initiative.id, 0, new Set());
      }
   }
   return rows;
}
