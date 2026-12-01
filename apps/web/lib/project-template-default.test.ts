import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findDefaultTeamProjectTemplate } from './project-template-default';
import type { ProjectTemplate } from '../services/project-templates.service';

function makeTemplate(
   overrides: Partial<ProjectTemplate> & Pick<ProjectTemplate, 'id' | 'scope'>
): ProjectTemplate {
   return {
      workspaceId: 'workspace-1',
      name: overrides.id,
      createdBy: 'member-1',
      isDefault: false,
      config: {},
      createdAt: '2026-10-17T00:00:00.000Z',
      updatedAt: '2026-10-17T00:00:00.000Z',
      ...overrides,
   };
}

describe('findDefaultTeamProjectTemplate', () => {
   const templates = [
      makeTemplate({ id: 'workspace-default', scope: 'workspace', isDefault: true }),
      makeTemplate({ id: 'other-team-default', scope: 'team', teamId: 'team-2', isDefault: true }),
      makeTemplate({ id: 'team-template', scope: 'team', teamId: 'team-1' }),
      makeTemplate({ id: 'team-default', scope: 'team', teamId: 'team-1', isDefault: true }),
   ];

   it('returns only the default team-scoped template for the selected team', () => {
      assert.equal(findDefaultTeamProjectTemplate(templates, 'team-1')?.id, 'team-default');
   });

   it('does not select a workspace default or another team’s default', () => {
      assert.equal(findDefaultTeamProjectTemplate(templates, 'team-3'), undefined);
      assert.equal(findDefaultTeamProjectTemplate(templates), undefined);
   });
});
