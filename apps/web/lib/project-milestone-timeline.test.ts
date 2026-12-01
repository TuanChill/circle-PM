import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
   groupProjectMilestoneMarkers,
   projectMilestoneTimelineDate,
} from './project-milestone-timeline';

describe('project milestone timeline helpers', () => {
   it('uses the target date before a recorded completion date', () => {
      assert.equal(
         projectMilestoneTimelineDate({
            targetDate: '2026-11-01',
            completedAt: '2026-11-03',
         }),
         '2026-11-01'
      );
      assert.equal(projectMilestoneTimelineDate({ completedAt: '2026-11-03' }), '2026-11-03');
      assert.equal(projectMilestoneTimelineDate({}), undefined);
   });

   it('omits undated milestones and groups nearby markers in stable order', () => {
      const milestones = [
         { id: 'later', name: 'Later', targetDate: '2026-11-20', completed: false },
         { id: 'undated', name: 'Undated', completed: false },
         { id: 'near-b', name: 'Near B', targetDate: '2026-11-02', completed: false },
         { id: 'near-a', name: 'Near A', targetDate: '2026-11-01', completed: false },
      ];
      const positions: Record<string, number> = {
         '2026-11-01': 100,
         '2026-11-02': 112,
         '2026-11-20': 300,
      };

      const groups = groupProjectMilestoneMarkers(
         milestones,
         (date) => positions[date] ?? Number.NaN
      );

      assert.deepEqual(
         groups.map(({ position, milestones: items }) => ({
            position,
            ids: items.map(({ id }) => id),
         })),
         [
            { position: 106, ids: ['near-a', 'near-b'] },
            { position: 300, ids: ['later'] },
         ]
      );
   });

   it('keeps markers separate when their positions exceed the cluster threshold', () => {
      const groups = groupProjectMilestoneMarkers(
         [
            { id: 'first', name: 'First', targetDate: '2026-11-01', completed: false },
            { id: 'second', name: 'Second', targetDate: '2026-11-02', completed: false },
         ],
         (date) => (date.endsWith('01') ? 10 : 27)
      );

      assert.equal(groups.length, 2);
   });
});
