/**
 * Completion time for a project after a status change: stamped on entering the
 * `completed` category, kept while it stays there, cleared when it leaves.
 */
export function nextProjectCompletedAt(
  previousCategory: string | undefined,
  nextCategory: string,
  currentCompletedAt: Date | null | undefined,
  now: Date,
): Date | null {
  if (nextCategory !== 'completed') return null;
  if (previousCategory === 'completed' && currentCompletedAt) return currentCompletedAt;
  return now;
}
