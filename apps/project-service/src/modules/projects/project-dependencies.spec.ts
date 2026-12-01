import type { EntityManager } from '@mikro-orm/core';
import { ProjectsService } from './projects.service';
import { Project, ProjectDependency, ProjectTeam, Team } from '../../data-access';

jest.mock('@mikro-orm/core', () => ({
  EntityManager: class MockEntityManager {},
}));

jest.mock('../../data-access', () => {
  class MockProject {
    constructor(partial?: Record<string, unknown>) {
      Object.assign(this, partial);
    }
  }
  class MockProjectDependency {
    constructor(partial?: Record<string, unknown>) {
      Object.assign(this, partial);
    }
  }
  class MockProjectTeam {}
  class MockTeam {}

  return {
    Initiative: class MockInitiative {},
    Issue: class MockIssue {},
    Label: class MockLabel {},
    LabelGroup: class MockLabelGroup {},
    Member: class MockMember {},
    Project: MockProject,
    ProjectActivity: class MockProjectActivity {},
    ProjectDependency: MockProjectDependency,
    ProjectLabel: class MockProjectLabel {},
    ProjectMember: class MockProjectMember {},
    ProjectMilestone: class MockProjectMilestone {},
    ProjectStatus: class MockProjectStatus {},
    ProjectSubscription: class MockProjectSubscription {},
    ProjectTeam: MockProjectTeam,
    ProjectUpdate: class MockProjectUpdate {},
    Team: MockTeam,
    Workspace: class MockWorkspace {},
    WorkspaceMember: class MockWorkspaceMember {},
    toSafeMember: (member: unknown) => member,
  };
});

interface ProjectRecord {
  id: string;
  teamId: string;
  name?: string;
  statusId?: string;
  statusCategory?: string;
  priorityId?: string;
  healthId?: string;
  percentComplete?: number;
  icon?: string;
  startDate?: Date;
  targetDate?: Date;
  description?: unknown[];
  resources?: unknown[];
  [key: string]: unknown;
}

interface DependencyRecord {
  blockingProjectId: string;
  blockedProjectId: string;
}

function createHarness(options?: {
  projects?: ProjectRecord[];
  projectTeamLinks?: Array<{ projectId: string; teamId: string }>;
  teams?: Array<{ id: string; workspaceId?: string }>;
  dependencies?: DependencyRecord[];
  accessibleTeamIds?: string[];
}) {
  const projects = new Map(
    (
      options?.projects ?? [
        { id: 'project-a', teamId: 'team-a' },
        { id: 'project-b', teamId: 'team-b' },
      ]
    ).map((project) => [project.id, project]),
  );
  const projectTeamLinks = options?.projectTeamLinks ?? [];
  const teams = new Map(
    (
      options?.teams ?? [
        { id: 'team-a', workspaceId: 'workspace-1' },
        { id: 'team-b', workspaceId: 'workspace-1' },
      ]
    ).map((team) => [team.id, team]),
  );
  const dependencies = options?.dependencies ?? [];
  const accessibleTeamIds = options?.accessibleTeamIds ?? ['team-a', 'team-b'];

  const em = {
    findOne: jest.fn(async (entity: unknown, where: Record<string, unknown>) => {
      if (entity === Project) return projects.get(String(where.id)) ?? null;
      if (entity === ProjectDependency) {
        return (
          dependencies.find(
            (dependency) =>
              dependency.blockingProjectId === where.blockingProjectId &&
              dependency.blockedProjectId === where.blockedProjectId,
          ) ?? null
        );
      }
      return null;
    }),
    find: jest.fn(async (entity: unknown, where: Record<string, unknown>) => {
      if (entity === ProjectTeam) {
        const projectId = where.projectId;
        if (typeof projectId === 'string') {
          return projectTeamLinks.filter((link) => link.projectId === projectId);
        }
        const ids = (projectId as { $in?: string[] } | undefined)?.$in ?? [];
        return projectTeamLinks.filter((link) => ids.includes(link.projectId));
      }
      if (entity === Team) {
        const ids = (where.id as { $in?: string[] } | undefined)?.$in ?? [];
        return ids.map((id) => teams.get(id)).filter(Boolean);
      }
      if (entity === ProjectDependency) {
        const filters = (where.$or as Array<Record<string, unknown>> | undefined) ?? [];
        const ids = new Set(
          filters.flatMap((filter) => [
            ...((filter.blockingProjectId as { $in?: string[] } | undefined)?.$in ?? []),
            ...((filter.blockedProjectId as { $in?: string[] } | undefined)?.$in ?? []),
          ]),
        );
        return dependencies.filter(
          (dependency) =>
            ids.has(dependency.blockingProjectId) || ids.has(dependency.blockedProjectId),
        );
      }
      if (entity === Project) {
        const ids = (where.id as { $in?: string[] } | undefined)?.$in ?? [];
        return ids.map((id) => projects.get(id)).filter(Boolean);
      }
      return [];
    }),
    persist: jest.fn(),
    remove: jest.fn(),
    flush: jest.fn(async () => undefined),
  } as unknown as EntityManager;
  const workspacesService = {
    getAccessibleTeamIds: jest.fn(async () => accessibleTeamIds),
  };
  return { em, service: new ProjectsService(em, workspacesService as never) };
}

describe('ProjectsService project dependencies', () => {
  it.each([
    ['blocked-by', 'project-b', 'project-a'],
    ['blocking', 'project-a', 'project-b'],
  ] as const)(
    'persists the correct end-to-start direction for %s',
    async (relation, blockingProjectId, blockedProjectId) => {
      const { em, service } = createHarness();
      jest.spyOn(service, 'findOne').mockResolvedValue({ id: 'project-a' } as never);

      await service.createDependency(
        'project-a',
        { relation, projectId: 'project-b' },
        'member-1',
      );

      expect(em.persist).toHaveBeenCalledWith(
        expect.objectContaining({ blockingProjectId, blockedProjectId }),
      );
      expect(em.flush).toHaveBeenCalledTimes(1);
    },
  );

  it('does not create a duplicate dependency', async () => {
    const existing = { blockingProjectId: 'project-b', blockedProjectId: 'project-a' };
    const { em, service } = createHarness({ dependencies: [existing] });
    jest.spyOn(service, 'findOne').mockResolvedValue({ id: 'project-a' } as never);

    await service.createDependency(
      'project-a',
      { relation: 'blocked-by', projectId: 'project-b' },
      'member-1',
    );

    expect(em.persist).not.toHaveBeenCalled();
    expect(em.flush).not.toHaveBeenCalled();
  });

  it.each([
    {
      label: 'different workspaces',
      teams: [
        { id: 'team-a', workspaceId: 'workspace-1' },
        { id: 'team-b', workspaceId: 'workspace-2' },
      ],
    },
    {
      label: 'a project team without a workspace',
      teams: [{ id: 'team-a', workspaceId: 'workspace-1' }, { id: 'team-b' }],
    },
  ])('rejects a dependency across $label', async ({ teams }) => {
    const { em, service } = createHarness({ teams });

    await expect(
      service.createDependency(
        'project-a',
        { relation: 'blocked-by', projectId: 'project-b' },
        'member-1',
      ),
    ).rejects.toThrow(
      'Project dependencies can only connect projects in the same workspace',
    );
    expect(em.persist).not.toHaveBeenCalled();
    expect(em.flush).not.toHaveBeenCalled();
  });

  it('rejects self-dependencies before reading project data', async () => {
    const { em, service } = createHarness();

    await expect(
      service.createDependency(
        'project-a',
        { relation: 'blocked-by', projectId: 'project-a' },
        'member-1',
      ),
    ).rejects.toThrow('A project cannot depend on itself');
    expect(em.findOne).not.toHaveBeenCalled();
    expect(em.persist).not.toHaveBeenCalled();
  });

  it('checks access before revealing whether a dependency exists', async () => {
    const { em, service } = createHarness({ accessibleTeamIds: [] });

    await expect(
      service.deleteDependency('project-a', 'blocked-by', 'project-b', 'outsider'),
    ).rejects.toThrow('Project project-a not found');
    expect(em.findOne).not.toHaveBeenCalledWith(ProjectDependency, expect.anything());
    expect(em.remove).not.toHaveBeenCalled();
  });

  it('removes only the requested relationship after access checks', async () => {
    const dependency = {
      blockingProjectId: 'project-b',
      blockedProjectId: 'project-a',
    };
    const { em, service } = createHarness({ dependencies: [dependency] });
    jest.spyOn(service, 'findOne').mockResolvedValue({ id: 'project-a' } as never);

    await service.deleteDependency('project-a', 'blocked-by', 'project-b', 'member-1');

    expect(em.remove).toHaveBeenCalledWith(dependency);
    expect(em.flush).toHaveBeenCalledTimes(1);
  });

  it('hides dependencies whose related project is outside the member scope', async () => {
    const { service } = createHarness({
      projects: [
        {
          id: 'project-a',
          teamId: 'team-a',
          name: 'Project A',
          statusId: 'in-progress',
          statusCategory: 'started',
          priorityId: 'low',
          healthId: 'no-update',
          percentComplete: 0,
          icon: 'Cuboid',
          description: [],
          resources: [],
        },
        { id: 'project-b', teamId: 'team-b' },
      ],
      dependencies: [{ blockingProjectId: 'project-b', blockedProjectId: 'project-a' }],
      accessibleTeamIds: ['team-a'],
    });

    const project = await service.findOne('project-a', 'member-1');

    expect(project.blockedByIds).toEqual([]);
    expect(project.blockingIds).toEqual([]);
  });

  it('marks only date-proven overlaps as violated and leaves missing dates unverified', async () => {
    const { service } = createHarness({
      projects: [
        {
          id: 'project-a',
          teamId: 'team-a',
          name: 'Project A',
          statusId: 'in-progress',
          statusCategory: 'started',
          priorityId: 'low',
          healthId: 'no-update',
          percentComplete: 0,
          icon: 'Cuboid',
          startDate: new Date('2026-04-10T00:00:00.000Z'),
          description: [],
          resources: [],
        },
        {
          id: 'project-b',
          teamId: 'team-b',
          targetDate: new Date('2026-04-11T00:00:00.000Z'),
        },
        { id: 'project-c', teamId: 'team-c' },
      ],
      teams: [
        { id: 'team-a', workspaceId: 'workspace-1' },
        { id: 'team-b', workspaceId: 'workspace-1' },
        { id: 'team-c', workspaceId: 'workspace-1' },
      ],
      accessibleTeamIds: ['team-a', 'team-b', 'team-c'],
      dependencies: [
        { blockingProjectId: 'project-b', blockedProjectId: 'project-a' },
        { blockingProjectId: 'project-c', blockedProjectId: 'project-a' },
      ],
    });

    const project = await service.findOne('project-a', 'member-1');

    expect(project.violatedBlockedByIds).toEqual(['project-b']);
    expect(project.unverifiedBlockedByIds).toEqual(['project-c']);
  });
});
