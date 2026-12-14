interface Timestamped {
   id: string;
   createdAt?: string;
}

export type IssueTimelineEntry<TEvent, TComment> =
   | { kind: 'event'; item: TEvent }
   | { kind: 'comment'; item: TComment };

/**
 * Interleaves activity events and comments into one chronological timeline.
 * Dated entries sort by time (an event wins a tie with a comment); undated
 * entries follow in their input order, events before comments.
 */
export function mergeIssueTimeline<TEvent extends Timestamped, TComment extends Timestamped>(
   events: TEvent[],
   comments: TComment[]
): IssueTimelineEntry<TEvent, TComment>[] {
   const entries = [
      ...events.map((item) => ({ kind: 'event' as const, item })),
      ...comments.map((item) => ({ kind: 'comment' as const, item })),
   ].map((entry, order) => ({ entry, order, time: Date.parse(entry.item.createdAt ?? '') }));

   return entries
      .sort((left, right) => {
         const leftDated = Number.isFinite(left.time);
         const rightDated = Number.isFinite(right.time);
         if (leftDated && rightDated && left.time !== right.time) return left.time - right.time;
         if (leftDated !== rightDated) return leftDated ? -1 : 1;
         return left.order - right.order;
      })
      .map(({ entry }) => entry as IssueTimelineEntry<TEvent, TComment>);
}
