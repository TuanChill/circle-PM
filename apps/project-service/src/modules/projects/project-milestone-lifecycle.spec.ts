import type { EntityManager } from '@mikro-orm/core';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { Issue, Project, ProjectMilestone } from '../../data-access';

jest.mock('@mikro-orm/core', () => ({
  EntityManager: class MockEntityManager {},
}));

jest.mock('../../data-access', () => {
  class Record {
    constructor(partial?: object) {
      Object.assign(this, partial);
    }
  }
  return {
    Initiative: class MockInitiative {},
    Issue: class MockIssue {},
    IssueActivity: class MockIssueActivity extends Record {},
    Label: class MockLabel {},
    LabelGroup: class MockLabelGroup {},
    Member: class MockMember {},
    Project: class MockProject {},
    ProjectActivity: class MockProjectActivity {},
    ProjectDependency: class MockProjectDependency {},
    ProjectLabel: class MockProjectLabel {},
    ProjectMember: class MockProjectMember {},
    ProjectMilestone: class MockProjectMilestone extends Record {},
    ProjectStatus: class MockProjectStatus {},
    ProjectSubscription: class MockProjectSubscription {},
    ProjectTeam: class MockProjectTeam {},
    ProjectUpdate: class MockProjectUpdate {},
    Team: class MockTeam {},
    Workspace: class MockWorkspace {},
    WorkspaceMember: class MockWorkspaceMember {},
    toSafeMember: (member: unknown) => member,
  };
});

interface MilestoneRow {
  id: string;
  projectId: string;
  name: string;
  orderIndex: number;
  description?: string;
  targetDate?: Date;
  completed?: boolean;
  completedAt?: Date | null;
}

interface IssueRow {
  identifier: string;
  projectId: string;
  milestone?: string;
}

function matches(row: object, where: object) {
  return Object.entries(where).every(
    ([key, value]) => (row as Record<string, unknown>)[key] === value,
  );
}

function createHarness() {
  const milestones: MilestoneRow[] = [
    { id: 'm1', projectId: 'p1', name: 'Alpha', orderIndex: 0 },
    { id: 'm2', projectId: 'p1', name: 'Beta', orderIndex: 1 },
    { id: 'other', projectId: 'p2', name: 'Elsewhere', orderIndex: 0 },
  ];
  const issues: IssueRow[] = [
    { identifier: 'ENG-1', projectId: 'p1', milestone: 'Alpha' },
    { identifier: 'ENG-2', projectId: 'p1', milestone: 'Beta' },
    { identifier: 'ENG-3', projectId: 'p2', milestone: 'Alpha' },
  ];
  const persisted: object[] = [];
  const removed: object[] = [];
  const tableFor = (entity: unknown): object[] =>
    entity === ProjectMilestone ? milestones : entity === Issue ? issues : [];

  const em = {
    findOne: jest.fn(async (entity: unknown, where: object) => {
      if (entity === Project) {
        const id = (where as { id: string }).id;
        return id === 'p1' || id === 'p2' ? { id, teamId: 'team-a' } : null;
      }
      return tableFor(entity).find((row) => matches(row, where)) ?? null;
    }),
    find: jest.fn(async (entity: unknown, where: object) =>
      tableFor(entity).filter((row) => matches(row, where)),
    ),
    persist: jest.fn((entity: object) => persisted.push(entity)),
    remove: jest.fn((entity: object) => removed.push(entity)),
    flush: jest.fn(async () => undefined),
  };
  const service = new ProjectsService(em as unknown as EntityManager, {} as never);
  const internals = service as unknown as Record<string, jest.Mock>;
  internals.assertProjectAccess = jest.fn(async () => ['team-a']);
  internals.recordActivity = jest.fn(async () => undefined);
  internals.findDetail = jest.fn(async (projectId: string) => ({ id: projectId }));
  return { service, em, milestones, issues, persisted, removed, internals };
}

describe('project milestone lifecycle', () => {
  it('adds milestones at the end with trimmed fields and rejects duplicates', async () => {
    const { service, persisted } = createHarness();
    await service.addMilestone(
      'p1',
      { name: '  Gamma ', description: ' first cut ', targetDate: '2026-12-31' },
      'member-1',
    );
    expect(persisted[0]).toMatchObject({
      name: 'Gamma',
      description: 'first cut',
      orderIndex: 2,
      completed: false,
      targetDate: new Date('2026-12-31T00:00:00.000Z'),
    });
    await expect(
      service.addMilestone('p1', { name: 'Alpha' }, 'member-1'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.addMilestone(
        'p1',
        { name: 'Bad date', targetDate: '2026-02-30' },
        'member-1',
      ),
    ).rejects.toThrow('valid YYYY-MM-DD');
  });

  it('renames a milestone and moves only this project issue references', async () => {
    const { service, issues, milestones, persisted } = createHarness();
    await service.updateMilestone('p1', 'm1', { name: 'Alpha 2' }, 'member-1');
    expect(milestones[0].name).toBe('Alpha 2');
    expect(issues.map((issue) => issue.milestone)).toEqual(['Alpha 2', 'Beta', 'Alpha']);
    expect(persisted).toHaveLength(1);
    expect(persisted[0]).toMatchObject({ issueIdentifier: 'ENG-1', event: 'milestone' });
  });

  it('updates description and clears the target date without renaming', async () => {
    const { service, milestones } = createHarness();
    milestones[1].targetDate = new Date('2026-05-01T00:00:00.000Z');
    await service.updateMilestone(
      'p1',
      'm2',
      { description: '  ', targetDate: null },
      'member-1',
    );
    expect(milestones[1]).toMatchObject({ name: 'Beta', description: undefined });
    expect(milestones[1].targetDate).toBeUndefined();
  });

  it('rejects empty updates, duplicate names, and milestones from another project', async () => {
    const { service } = createHarness();
    await expect(service.updateMilestone('p1', 'm1', {}, 'member-1')).rejects.toThrow(
      'At least one milestone property is required',
    );
    await expect(
      service.updateMilestone('p1', 'm1', { name: 'Beta' }, 'member-1'),
    ).rejects.toThrow('already exists');
    await expect(
      service.updateMilestone('p1', 'other', { name: 'X' }, 'member-1'),
    ).rejects.toThrow(NotFoundException);
    await expect(service.deleteMilestone('p1', 'other', 'member-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('deletes a milestone and unlinks only its project issues', async () => {
    const { service, issues, removed, persisted } = createHarness();
    await service.deleteMilestone('p1', 'm1', 'member-1');
    expect(removed).toEqual([expect.objectContaining({ id: 'm1' })]);
    expect(issues.map((issue) => issue.milestone)).toEqual([undefined, 'Beta', 'Alpha']);
    expect(persisted[0]).toMatchObject({ text: 'removed milestone Alpha' });
  });

  it('reorders only when every milestone of the project is listed exactly once', async () => {
    const { service, milestones } = createHarness();
    await service.reorderMilestones('p1', { milestoneIds: ['m2', 'm1'] }, 'member-1');
    expect(milestones.slice(0, 2).map((m) => m.orderIndex)).toEqual([1, 0]);
    const invalidOrders = [['m1'], ['m1', 'm1'], ['m1', 'other'], ['m1', 'm2', 'm2']];
    await Promise.all(
      invalidOrders.map((milestoneIds) =>
        expect(
          service.reorderMilestones('p1', { milestoneIds }, 'member-1'),
        ).rejects.toThrow('every milestone'),
      ),
    );
  });

  it('toggles completion and records the completion time', async () => {
    const { service, milestones } = createHarness();
    await service.toggleMilestone('p1', 'm1', 'member-1');
    expect(milestones[0].completed).toBe(true);
    expect(milestones[0].completedAt).toBeInstanceOf(Date);
    await service.toggleMilestone('p1', 'm1', 'member-1');
    expect(milestones[0]).toMatchObject({ completed: false, completedAt: null });
  });

  it('checks project access before any milestone mutation', async () => {
    const { service, internals, em } = createHarness();
    internals.assertProjectAccess.mockRejectedValue(new NotFoundException('hidden'));
    await expect(service.deleteMilestone('p1', 'm1', 'outsider')).rejects.toThrow(
      'hidden',
    );
    await expect(
      service.reorderMilestones('p1', { milestoneIds: ['m1', 'm2'] }, 'outsider'),
    ).rejects.toThrow('hidden');
    expect(em.flush).not.toHaveBeenCalled();
  });
});
