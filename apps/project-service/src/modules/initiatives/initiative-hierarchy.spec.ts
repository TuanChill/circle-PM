import {
  buildInitiativeHierarchySummaries,
  findInitiativeHierarchyViolation,
} from './initiative-hierarchy';

describe('initiative hierarchy', () => {
  it('supports multiple parents and deduplicates projects from descendant branches', () => {
    const edges = [
      { parentInitiativeId: 'parent-a', childInitiativeId: 'child' },
      { parentInitiativeId: 'parent-b', childInitiativeId: 'child' },
      { parentInitiativeId: 'child', childInitiativeId: 'grandchild' },
    ];
    const directProjects = new Map([
      ['parent-a', ['shared-project', 'parent-project']],
      ['parent-b', ['shared-project']],
      ['child', ['shared-project', 'child-project']],
      ['grandchild', ['grandchild-project']],
    ]);

    const summaries = buildInitiativeHierarchySummaries(
      ['parent-a', 'parent-b', 'child', 'grandchild'],
      edges,
      directProjects,
    );

    expect(summaries.get('child')).toMatchObject({
      parentInitiativeIds: ['parent-a', 'parent-b'],
      childInitiativeIds: ['grandchild'],
      descendantInitiativeIds: ['grandchild'],
      rollupProjectIds: ['shared-project', 'child-project', 'grandchild-project'],
    });
    expect(summaries.get('parent-a')?.rollupProjectIds).toEqual([
      'shared-project',
      'parent-project',
      'child-project',
      'grandchild-project',
    ]);
    expect(summaries.get('parent-b')?.rollupProjectIds).toEqual([
      'shared-project',
      'child-project',
      'grandchild-project',
    ]);
  });

  it('allows five levels and rejects a sixth level', () => {
    const fiveLevelTree = [
      { parentInitiativeId: 'one', childInitiativeId: 'two' },
      { parentInitiativeId: 'two', childInitiativeId: 'three' },
      { parentInitiativeId: 'three', childInitiativeId: 'four' },
      { parentInitiativeId: 'four', childInitiativeId: 'five' },
    ];
    expect(
      findInitiativeHierarchyViolation(
        ['one', 'two', 'three', 'four', 'five'],
        fiveLevelTree,
      ),
    ).toBeUndefined();
    expect(
      findInitiativeHierarchyViolation(
        ['one', 'two', 'three', 'four', 'five', 'six'],
        [...fiveLevelTree, { parentInitiativeId: 'five', childInitiativeId: 'six' }],
      ),
    ).toEqual({ type: 'max-depth', maxDepth: 5 });
  });

  it('rejects cycles, self-links, and relationships to missing initiatives', () => {
    expect(
      findInitiativeHierarchyViolation(
        ['a', 'b'],
        [
          { parentInitiativeId: 'a', childInitiativeId: 'b' },
          { parentInitiativeId: 'b', childInitiativeId: 'a' },
        ],
      ),
    ).toEqual({ type: 'cycle' });
    expect(
      findInitiativeHierarchyViolation(
        ['a'],
        [{ parentInitiativeId: 'a', childInitiativeId: 'a' }],
      ),
    ).toEqual({ type: 'self-parent', initiativeId: 'a' });
    expect(
      findInitiativeHierarchyViolation(
        ['a'],
        [{ parentInitiativeId: 'missing', childInitiativeId: 'a' }],
      ),
    ).toEqual({ type: 'missing-initiative', initiativeId: 'missing' });
  });
});
