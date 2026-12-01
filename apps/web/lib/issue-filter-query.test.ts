import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMilestoneQuickFilterHref, serializeIssueFilters } from './issue-filter-query';

describe('issue filter query helpers', () => {
   it('serializes a milestone quick filter into the scoped project issues URL', () => {
      const href = buildMilestoneQuickFilterHref('workspace one', 'project/1', 'Beta & GA');
      const url = new URL(href, 'https://circle.test');

      assert.equal(url.pathname, '/workspace%20one/project/project%2F1/issues');
      assert.deepEqual(JSON.parse(url.searchParams.get('filters') ?? 'null'), [
         { columnId: 'milestone', type: 'option', operator: 'is', values: ['Beta & GA'] },
      ]);
   });

   it('omits empty issue filters from API parameters', () => {
      assert.equal(serializeIssueFilters([]), undefined);
   });
});
