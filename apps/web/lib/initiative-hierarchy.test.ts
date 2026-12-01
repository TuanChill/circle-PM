import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Initiative } from '@/services/initiatives.service';
import { flattenInitiativeHierarchy } from './initiative-hierarchy';

const initiative = (id: string, parentInitiativeIds: string[] = []) =>
   ({ id, name: id, parentInitiativeIds }) as Initiative;

describe('initiative hierarchy rows', () => {
   it('keeps non-matching ancestors visible as context for a matching descendant', () => {
      const rows = flattenInitiativeHierarchy(
         [initiative('parent'), initiative('child', ['parent']), initiative('other')],
         ['child']
      );

      assert.deepEqual(
         rows.map(({ initiative: entry, depth, isContextOnly }) => ({
            id: entry.id,
            depth,
            isContextOnly,
         })),
         [
            { id: 'parent', depth: 0, isContextOnly: true },
            { id: 'child', depth: 1, isContextOnly: false },
         ]
      );
   });

   it('places a multi-parent initiative under each parent without looping', () => {
      const rows = flattenInitiativeHierarchy(
         [
            initiative('parent-a'),
            initiative('parent-b'),
            initiative('child', ['parent-a', 'parent-b']),
         ],
         ['parent-a', 'parent-b', 'child']
      );

      assert.deepEqual(
         rows.map(({ key }) => key),
         ['parent-a', 'parent-a/child', 'parent-b', 'parent-b/child']
      );
   });

   it('auto-expands context ancestors so a filtered match remains reachable', () => {
      const rows = flattenInitiativeHierarchy(
         [initiative('parent'), initiative('child', ['parent'])],
         ['child'],
         new Set(['parent'])
      );

      assert.deepEqual(
         rows.map(({ initiative: entry }) => entry.id),
         ['parent', 'child']
      );
   });
});
