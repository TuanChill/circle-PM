import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeIssueTimeline } from './issue-timeline';

const event = (id: string, createdAt?: string) => ({ id, createdAt });
const comment = (id: string, createdAt?: string) => ({ id, createdAt });
const ids = (entries: { kind: string; item: { id: string } }[]) =>
   entries.map((entry) => `${entry.kind}:${entry.item.id}`);

describe('mergeIssueTimeline', () => {
   it('interleaves events and comments by creation time', () => {
      const timeline = mergeIssueTimeline(
         [event('created', '2026-12-01T10:00:00Z'), event('status', '2026-12-01T12:00:00Z')],
         [comment('c1', '2026-12-01T11:00:00Z'), comment('c2', '2026-12-01T13:00:00Z')]
      );
      assert.deepEqual(ids(timeline), [
         'event:created',
         'comment:c1',
         'event:status',
         'comment:c2',
      ]);
   });

   it('keeps input order for undated entries, events before comments', () => {
      const timeline = mergeIssueTimeline(
         [event('e2', '2026-12-01T12:00:00Z'), event('e1')],
         [comment('c1'), comment('c0', '2026-12-01T09:00:00Z')]
      );
      assert.deepEqual(ids(timeline), ['comment:c0', 'event:e2', 'event:e1', 'comment:c1']);
   });

   it('places an event before a comment created at the same instant', () => {
      const at = '2026-12-01T10:00:00Z';
      assert.deepEqual(ids(mergeIssueTimeline([event('e', at)], [comment('c', at)])), [
         'event:e',
         'comment:c',
      ]);
   });
});
