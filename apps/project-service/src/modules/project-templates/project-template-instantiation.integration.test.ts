import { EntityManager, MikroORM, RequestContext } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { BadRequestException } from '@nestjs/common';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
// oxlint-disable-next-line import/no-unassigned-import -- MikroORM legacy decorators require reflect metadata.
import 'reflect-metadata';
import { ProjectTemplatesService } from './project-templates.service';
import {
  Issue,
  IssueActivity,
  IssueStatus,
  Member,
  Project,
  ProjectActivity,
  ProjectTemplate,
  Team,
  Workspace,
  WorkspaceMember,
} from '../../data-access';
import { ALL_ENTITIES } from '../../data-access/all.entity';
import { IssuesService } from '../issues/issues.service';
import { ProjectsService } from '../projects/projects.service';
import { WorkspacesService } from '../workspaces/workspaces.service';

let testOrm: MikroORM<PostgreSqlDriver> | undefined;
let testSchema: string | undefined;
let projectTemplatesService: ProjectTemplatesService | undefined;
const templateOwnerId = randomUUID();
const templateWorkspaceId = randomUUID();
const templateWorkspaceMembershipId = randomUUID();
const templateTeamId = randomUUID();
const foreignTeamId = randomUUID();
const foreignStatusId = randomUUID();
const projectTemplateId = randomUUID();

function getTestDatabaseConfig(databaseUrl: string) {
  let connection: URL;
  try {
    connection = new URL(databaseUrl);
  } catch {
    throw new Error(
      'ISSUE_PERSISTENCE_TEST_DATABASE_URL must be a valid local PostgreSQL URL',
    );
  }

  const databaseName = decodeURIComponent(connection.pathname.slice(1));
  const isLocalHost = new Set(['127.0.0.1', 'localhost', '::1']).has(connection.hostname);
  if (
    !['postgres:', 'postgresql:'].includes(connection.protocol) ||
    !isLocalHost ||
    databaseName !== 'circle_test' ||
    decodeURIComponent(connection.username) !== 'circle_test'
  ) {
    throw new Error(
      'Project template persistence tests only connect to local circle_test as circle_test',
    );
  }

  return {
    host: connection.hostname,
    port: Number(connection.port || 5432),
    dbName: databaseName,
    user: decodeURIComponent(connection.username),
    password: decodeURIComponent(connection.password),
  };
}

describe('Project template instantiation transaction', () => {
  before(async () => {
    const databaseUrl = process.env.ISSUE_PERSISTENCE_TEST_DATABASE_URL;
    if (!databaseUrl) {
      throw new Error(
        'ISSUE_PERSISTENCE_TEST_DATABASE_URL must point to the local test database',
      );
    }

    testSchema = `project_template_test_${randomUUID().replaceAll('-', '')}`;
    testOrm = await MikroORM.init<PostgreSqlDriver>({
      driver: PostgreSqlDriver,
      ...getTestDatabaseConfig(databaseUrl),
      entities: ALL_ENTITIES,
      schema: testSchema,
      allowGlobalContext: true,
      debug: false,
    });
    await testOrm.schema.create();

    const em = testOrm.em.fork();
    em.persist([
      new Member({
        id: templateOwnerId,
        email: 'template-owner@example.test',
        name: 'Template Owner',
        role: 'Member',
      }),
      new Workspace({
        id: templateWorkspaceId,
        name: 'Template Persistence Test',
        slug: 'template-persistence-test',
        ownerId: templateOwnerId,
        inviteCode: 'template-persistence-test-invite',
      }),
      new WorkspaceMember({
        id: templateWorkspaceMembershipId,
        workspaceId: templateWorkspaceId,
        memberId: templateOwnerId,
        role: 'Owner',
      }),
      new Team({
        id: templateTeamId,
        name: 'Template Team',
        icon: 'circle',
        workspaceId: templateWorkspaceId,
      }),
      new Team({
        id: foreignTeamId,
        name: 'Foreign Status Team',
        icon: 'circle',
        workspaceId: templateWorkspaceId,
      }),
      new IssueStatus({
        id: foreignStatusId,
        teamId: foreignTeamId,
        name: 'Foreign team status',
        color: '#777777',
        category: 'started',
      }),
      new ProjectTemplate({
        id: projectTemplateId,
        workspaceId: templateWorkspaceId,
        name: 'Invalid issue status',
        scope: 'workspace',
        createdBy: templateOwnerId,
        config: {
          issues: [
            {
              key: 'invalid-issue',
              title: 'Issue with a foreign-team status',
              statusId: foreignStatusId,
            },
          ],
        },
      }),
    ]);
    await em.flush();

    // Production uses the global EntityManager through MikroORM's request-context
    // middleware. The context-aware manager is required for nested service calls
    // inside ProjectTemplatesService.instantiate() to participate in its transaction.
    const requestEm = testOrm.em;
    const workspacesService = new WorkspacesService(requestEm);
    const projectsService = new ProjectsService(requestEm, workspacesService);
    const issuesService = new IssuesService(requestEm, workspacesService);
    projectTemplatesService = new ProjectTemplatesService(
      requestEm as EntityManager,
      workspacesService,
      projectsService,
      issuesService,
    );
  });

  after(async () => {
    if (!testOrm) return;
    try {
      if (testSchema) {
        try {
          await testOrm.schema.drop();
        } finally {
          await testOrm.schema.dropNamespace(testSchema);
        }
      }
    } finally {
      await testOrm.close(true);
      testOrm = undefined;
      testSchema = undefined;
      projectTemplatesService = undefined;
    }
  });

  it('rolls back the project and activities when a cloned issue fails real workflow validation', async () => {
    if (!testOrm || !projectTemplatesService) {
      throw new Error('Project template persistence test setup did not complete');
    }

    await RequestContext.create(testOrm.em, async () => {
      await assert.rejects(
        projectTemplatesService.instantiate(
          projectTemplateId,
          { name: 'Failed project clone', teamId: templateTeamId },
          templateOwnerId,
        ),
        (error: unknown) => error instanceof BadRequestException,
      );
    });

    const em = testOrm.em.fork({ clear: true });
    assert.equal(await em.count(Project, { name: 'Failed project clone' }), 0);
    assert.equal(await em.count(ProjectActivity), 0);
    assert.equal(await em.count(Issue), 0);
    assert.equal(await em.count(IssueActivity), 0);
    assert.ok(
      await em.findOne(ProjectTemplate, { id: projectTemplateId }),
      'the failed instantiation must leave its source template intact',
    );
  });
});
