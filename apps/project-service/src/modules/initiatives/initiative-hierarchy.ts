export interface InitiativeHierarchyEdge {
  parentInitiativeId: string;
  childInitiativeId: string;
}

export type InitiativeHierarchyViolation =
  | { type: 'self-parent'; initiativeId: string }
  | { type: 'missing-initiative'; initiativeId: string }
  | { type: 'cycle' }
  | { type: 'max-depth'; maxDepth: number };

export interface InitiativeHierarchySummary {
  parentInitiativeIds: string[];
  childInitiativeIds: string[];
  descendantInitiativeIds: string[];
  rollupProjectIds: string[];
}

export const MAX_INITIATIVE_HIERARCHY_DEPTH = 5;

/** Validate the directed parent-to-child graph before persisting a hierarchy change. */
export function findInitiativeHierarchyViolation(
  initiativeIds: readonly string[],
  edges: readonly InitiativeHierarchyEdge[],
  maxDepth = MAX_INITIATIVE_HIERARCHY_DEPTH,
): InitiativeHierarchyViolation | undefined {
  const ids = new Set(initiativeIds);
  const children = new Map<string, Set<string>>();
  const inDegree = new Map(initiativeIds.map((id) => [id, 0]));

  for (const edge of edges) {
    if (edge.parentInitiativeId === edge.childInitiativeId) {
      return { type: 'self-parent', initiativeId: edge.parentInitiativeId };
    }
    if (!ids.has(edge.parentInitiativeId)) {
      return { type: 'missing-initiative', initiativeId: edge.parentInitiativeId };
    }
    if (!ids.has(edge.childInitiativeId)) {
      return { type: 'missing-initiative', initiativeId: edge.childInitiativeId };
    }

    const nextChildren = children.get(edge.parentInitiativeId) ?? new Set<string>();
    if (!nextChildren.has(edge.childInitiativeId)) {
      nextChildren.add(edge.childInitiativeId);
      children.set(edge.parentInitiativeId, nextChildren);
      inDegree.set(
        edge.childInitiativeId,
        (inDegree.get(edge.childInitiativeId) ?? 0) + 1,
      );
    }
  }

  const depth = new Map(initiativeIds.map((id) => [id, 1]));
  const roots = initiativeIds.filter((id) => inDegree.get(id) === 0);
  const queue = [...roots];
  let visited = 0;

  while (queue.length > 0) {
    const parentId = queue.shift()!;
    visited += 1;
    for (const childId of children.get(parentId) ?? []) {
      const childDepth = Math.max(
        depth.get(childId) ?? 1,
        (depth.get(parentId) ?? 1) + 1,
      );
      if (childDepth > maxDepth) return { type: 'max-depth', maxDepth };
      depth.set(childId, childDepth);
      const remainingParents = (inDegree.get(childId) ?? 0) - 1;
      inDegree.set(childId, remainingParents);
      if (remainingParents === 0) queue.push(childId);
    }
  }

  return visited === initiativeIds.length ? undefined : { type: 'cycle' };
}

/** Build direct relationships and deduplicated descendant-project rollups. */
export function buildInitiativeHierarchySummaries(
  initiativeIds: readonly string[],
  edges: readonly InitiativeHierarchyEdge[],
  directProjectIdsByInitiative: ReadonlyMap<string, readonly string[]>,
): Map<string, InitiativeHierarchySummary> {
  const initiativeSet = new Set(initiativeIds);
  const parents = new Map(initiativeIds.map((id) => [id, new Set<string>()]));
  const children = new Map(initiativeIds.map((id) => [id, new Set<string>()]));

  for (const edge of edges) {
    if (
      !initiativeSet.has(edge.parentInitiativeId) ||
      !initiativeSet.has(edge.childInitiativeId) ||
      edge.parentInitiativeId === edge.childInitiativeId
    ) {
      continue;
    }
    parents.get(edge.childInitiativeId)?.add(edge.parentInitiativeId);
    children.get(edge.parentInitiativeId)?.add(edge.childInitiativeId);
  }

  const descendantCache = new Map<string, Set<string>>();
  const projectCache = new Map<string, Set<string>>();
  const resolveRollup = (id: string, path: Set<string>) => {
    const cachedDescendants = descendantCache.get(id);
    const cachedProjects = projectCache.get(id);
    if (cachedDescendants && cachedProjects) {
      return { descendants: cachedDescendants, projects: cachedProjects };
    }

    const nextPath = new Set(path).add(id);
    const descendants = new Set<string>();
    const projects = new Set(directProjectIdsByInitiative.get(id) ?? []);
    for (const childId of children.get(id) ?? []) {
      if (nextPath.has(childId)) continue;
      descendants.add(childId);
      const childRollup = resolveRollup(childId, nextPath);
      for (const descendantId of childRollup.descendants) descendants.add(descendantId);
      for (const projectId of childRollup.projects) projects.add(projectId);
    }
    descendantCache.set(id, descendants);
    projectCache.set(id, projects);
    return { descendants, projects };
  };

  return new Map(
    initiativeIds.map((id) => {
      const rollup = resolveRollup(id, new Set());
      return [
        id,
        {
          parentInitiativeIds: [...(parents.get(id) ?? [])].sort(),
          childInitiativeIds: [...(children.get(id) ?? [])].sort(),
          descendantInitiativeIds: [...rollup.descendants].sort(),
          rollupProjectIds: [...rollup.projects],
        },
      ];
    }),
  );
}
