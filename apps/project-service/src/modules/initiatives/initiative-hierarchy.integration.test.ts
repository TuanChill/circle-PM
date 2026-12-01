import { EntityManager, MikroORM, RequestContext } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { INestApplication, Inject, Module, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD, NestFactory, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
// tsx does not emit Nest's design:paramtypes metadata; bind the controller token explicitly.
// oxlint-disable-next-line import/no-unassigned-import -- Nest decorators require reflect metadata.
import 'reflect-metadata';
import request from 'supertest';
import { InitiativesController } from './initiatives.controller';
import { InitiativesService } from './initiatives.service';
import {
  Initiative,
  InitiativeHierarchy,
  Member,
  Project,
  Team,
  Workspace,
  WorkspaceMember,
} from '../../data-access';
import { ALL_ENTITIES } from '../../data-access/all.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { WorkspacesService } from '../workspaces/workspaces.service';

const TEST_JWT_SECRET = 'circle-local-initiative-hierarchy-test-secret';
let testOrm: MikroORM<PostgreSqlDriver> | undefined;
let testSchema: string | undefined;

Inject(InitiativesService)(InitiativesController, undefined, 0);

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({ secret: TEST_JWT_SECRET }),
  ],
  controllers: [InitiativesController],
  providers: [
    {
      provide: EntityManager,
      useFactory: () => {
        if (!testOrm)
          throw new Error('Local initiative hierarchy database is not initialized');
        return testOrm.em;
      },
    },
    {
      provide: WorkspacesService,
      useFactory: (em: EntityManager) => new WorkspacesService(em),
      inject: [EntityManager],
    },
    {
      provide: InitiativesService,
      useFactory: (em: EntityManager, workspaces: WorkspacesService) =>
        new InitiativesService(em, workspaces),
      inject: [EntityManager, WorkspacesService],
    },
    {
      provide: JwtStrategy,
      useFactory: () =>
        new JwtStrategy({
          get: (key: string) => (key === 'JWT_SECRET' ? TEST_JWT_SECRET : undefined),
        } as ConfigService),
    },
    {
      provide: APP_GUARD,
      useFactory: (reflector: Reflector) => new JwtAuthGuard(reflector),
      inject: [Reflector],
    },
  ],
})
class InitiativeHierarchyPersistenceTestModule {}

describe('Initiative hierarchy API persistence and authorization', () => {
  let app: INestApplication | undefined;
  let ownerToken: string;
  let outsiderToken: string;

  before(async () => {
    const databaseUrl = process.env.PROJECT_DEPENDENCY_TEST_DATABASE_URL;
    if (!databaseUrl) {
      throw new Error(
        'PROJECT_DEPENDENCY_TEST_DATABASE_URL must point to the local test database',
      );
    }

    const connection = new URL(databaseUrl);
    const databaseName = connection.pathname.slice(1);
    const localHosts = new Set(['127.0.0.1', 'localhost', '::1']);
    if (connection.protocol !== 'postgres:' && connection.protocol !== 'postgresql:') {
      throw new Error('Initiative hierarchy persistence tests require local PostgreSQL');
    }
    if (
      !localHosts.has(connection.hostname) ||
      databaseName !== 'circle_test' ||
      decodeURIComponent(connection.username) !== 'circle_test'
    ) {
      throw new Error(
        'Initiative hierarchy persistence tests only connect to local circle_test as circle_test',
      );
    }

    testSchema = `initiative_hierarchy_test_${randomUUID().replaceAll('-', '')}`;
    testOrm = await MikroORM.init<PostgreSqlDriver>({
      driver: PostgreSqlDriver,
      host: connection.hostname,
      port: Number(connection.port || 5432),
      dbName: databaseName,
      user: decodeURIComponent(connection.username),
      password: decodeURIComponent(connection.password),
      entities: ALL_ENTITIES,
      schema: testSchema,
      allowGlobalContext: true,
      debug: false,
    });
    await testOrm.schema.create();

    const em = testOrm.em.fork();
    const now = new Date();
    em.persist([
      new Member({
        id: 'initiative-owner',
        email: 'initiative-owner@example.test',
        name: 'Initiative Owner',
        role: 'Member',
      }),
      new Member({
        id: 'initiative-outsider',
        email: 'initiative-outsider@example.test',
        name: 'Initiative Outsider',
        role: 'Member',
      }),
      new Workspace({
        id: 'workspace-one',
        name: 'Workspace One',
        slug: 'workspace-one',
        ownerId: 'initiative-owner',
        inviteCode: 'workspace-one-invite',
      }),
      new Workspace({
        id: 'workspace-two',
        name: 'Workspace Two',
        slug: 'workspace-two',
        ownerId: 'initiative-owner',
        inviteCode: 'workspace-two-invite',
      }),
      new WorkspaceMember({
        id: 'workspace-one-owner',
        workspaceId: 'workspace-one',
        memberId: 'initiative-owner',
        role: 'Owner',
      }),
      new WorkspaceMember({
        id: 'workspace-two-owner',
        workspaceId: 'workspace-two',
        memberId: 'initiative-owner',
        role: 'Owner',
      }),
      new Team({
        id: 'team-one',
        name: 'Team One',
        icon: 'circle',
        workspaceId: 'workspace-one',
      }),
      new Team({
        id: 'team-two',
        name: 'Team Two',
        icon: 'circle',
        workspaceId: 'workspace-two',
      }),
      ...['project-shared', 'project-child', 'project-grandchild'].map(
        (id) =>
          new Project({
            id,
            name: id,
            teamId: 'team-one',
            statusId: 'in-progress',
            statusCategory: 'started',
            priorityId: 'no-priority',
            healthId: 'no-update',
            percentComplete: id === 'project-grandchild' ? 100 : 0,
            icon: 'Cuboid',
            description: [],
            resources: [],
            createdAt: now,
            updatedAt: now,
          }),
      ),
    ]);
    await em.flush();

    app = await NestFactory.create(InitiativeHierarchyPersistenceTestModule, {
      abortOnError: false,
      logger: ['error'],
    });
    app.setGlobalPrefix('circle/api');
    app.use((_request, _response, next) => {
      if (!testOrm) throw new Error('Local initiative hierarchy database was closed');
      RequestContext.create(testOrm.em, next);
    });
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    const jwtService = app.get(JwtService);
    ownerToken = await jwtService.signAsync({
      sub: 'initiative-owner',
      email: 'initiative-owner@example.test',
      name: 'Initiative Owner',
      role: 'Member',
    });
    outsiderToken = await jwtService.signAsync({
      sub: 'initiative-outsider',
      email: 'initiative-outsider@example.test',
      name: 'Initiative Outsider',
      role: 'Member',
    });
  });

  after(async () => {
    await app?.close();
    if (testOrm) {
      try {
        await testOrm.schema.drop();
        if (testSchema) await testOrm.schema.dropNamespace(testSchema);
      } finally {
        await testOrm.close(true);
      }
    }
    testOrm = undefined;
    testSchema = undefined;
  });

  it('persists multi-parent links, deduplicates descendant project rollups, and enforces scope/depth', async () => {
    if (!testOrm || !app)
      throw new Error('Local initiative hierarchy setup did not complete');

    const api = request(app.getHttpServer());
    const createInitiative = async (
      id: string,
      workspaceId = 'workspace-one',
      parentInitiativeIds: string[] = [],
      expectedStatus = 201,
    ) => {
      const response = await api
        .post('/circle/api/initiatives')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          id,
          name: id,
          status: 'active',
          workspaceId,
          ...(parentInitiativeIds.length > 0 ? { parentInitiativeIds } : {}),
        });
      assert.equal(response.status, expectedStatus, JSON.stringify(response.body));
      return response.body;
    };
    const replaceParents = (id: string, parentInitiativeIds: string[]) =>
      api
        .patch(`/circle/api/initiatives/${id}/parents`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ parentInitiativeIds });

    for (const id of ['parent-a', 'parent-b', 'child']) {
      // oxlint-disable-next-line no-await-in-loop -- fixtures are created in a fixed order
      await createInitiative(id);
    }
    const grandchild = await createInitiative('grandchild', 'workspace-one', ['child']);
    assert.deepEqual(grandchild.parentInitiativeIds, ['child']);
    await createInitiative('parent-other-workspace', 'workspace-two');

    const childProjects = await api
      .patch('/circle/api/initiatives/child')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ projectIds: ['project-shared', 'project-child'] });
    assert.equal(childProjects.status, 200, JSON.stringify(childProjects.body));
    const grandchildProjects = await api
      .patch('/circle/api/initiatives/grandchild')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ projectIds: ['project-shared', 'project-grandchild'] });
    assert.equal(grandchildProjects.status, 200, JSON.stringify(grandchildProjects.body));

    const parentLinks = await replaceParents('child', ['parent-a', 'parent-b']);
    assert.equal(parentLinks.status, 200, JSON.stringify(parentLinks.body));
    assert.deepEqual(parentLinks.body.parentInitiativeIds, ['parent-a', 'parent-b']);
    const parent = await api
      .get('/circle/api/initiatives/parent-a')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(parent.status, 200, JSON.stringify(parent.body));
    assert.deepEqual(parent.body.childInitiativeIds, ['child']);
    assert.deepEqual(parent.body.descendantInitiativeIds, ['child', 'grandchild']);
    assert.deepEqual(parent.body.projectIds, []);
    assert.deepEqual([...parent.body.rollupProjectIds].sort(), [
      'project-child',
      'project-grandchild',
      'project-shared',
    ]);
    assert.equal(parent.body.projectCount, 0);
    assert.equal(parent.body.rollupProjectCount, 3);
    assert.equal(parent.body.rollupCompletedProjectCount, 1);

    const storedRelations = testOrm.em.fork();
    assert.equal(await storedRelations.count(InitiativeHierarchy), 3);

    const cycle = await replaceParents('parent-a', ['child']);
    assert.equal(cycle.status, 400, JSON.stringify(cycle.body));
    assert.equal(await storedRelations.count(InitiativeHierarchy), 3);

    const crossWorkspace = await replaceParents('child', [
      'parent-a',
      'parent-b',
      'parent-other-workspace',
    ]);
    assert.equal(crossWorkspace.status, 400, JSON.stringify(crossWorkspace.body));
    assert.equal(await storedRelations.count(InitiativeHierarchy), 3);

    const depthIds = ['depth-1', 'depth-2', 'depth-3', 'depth-4', 'depth-5'];
    // oxlint-disable-next-line no-await-in-loop -- fixtures are created in a fixed order
    for (const id of depthIds) await createInitiative(id);
    for (let index = 1; index < depthIds.length; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- each level depends on the previous one
      const response = await replaceParents(depthIds[index], [depthIds[index - 1]]);
      assert.equal(response.status, 200, JSON.stringify(response.body));
    }
    await createInitiative('depth-6', 'workspace-one', ['depth-5'], 400);
    assert.equal(await testOrm.em.fork().findOne(Initiative, { id: 'depth-6' }), null);

    await createInitiative('race-a');
    await createInitiative('race-b');
    const concurrentChanges = await Promise.all([
      replaceParents('race-a', ['race-b']),
      replaceParents('race-b', ['race-a']),
    ]);
    assert.deepEqual(
      concurrentChanges.map((response) => response.status).sort(),
      [200, 400],
    );
    assert.equal(
      await storedRelations.count(InitiativeHierarchy, {
        parentInitiativeId: { $in: ['race-a', 'race-b'] },
      }),
      1,
    );

    const unauthorizedMutation = await api
      .patch('/circle/api/initiatives/child/parents')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ parentInitiativeIds: [] });
    assert.equal(unauthorizedMutation.status, 404);
    const forbiddenRead = await api
      .get('/circle/api/initiatives/child')
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(forbiddenRead.status, 404);
    const unauthenticated = await api
      .patch('/circle/api/initiatives/child/parents')
      .send({
        parentInitiativeIds: [],
      });
    assert.equal(unauthenticated.status, 401);

    const deletedParent = await api
      .delete('/circle/api/initiatives/parent-a')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(deletedParent.status, 200, JSON.stringify(deletedParent.body));
    const childAfterDelete = await api
      .get('/circle/api/initiatives/child')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(childAfterDelete.status, 200, JSON.stringify(childAfterDelete.body));
    assert.deepEqual(childAfterDelete.body.parentInitiativeIds, ['parent-b']);
    assert.equal(
      await storedRelations.count(InitiativeHierarchy, {
        parentInitiativeId: 'parent-a',
      }),
      0,
    );
  });
});
