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
import { CreateApiKeyDto } from './api-key.dto';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';
import { ApiKey, Member } from '../../data-access';
import { ALL_ENTITIES } from '../../data-access/all.entity';
import { ApiKeyOrJwtAuthGuard } from '../auth/guards/api-key-or-jwt-auth.guard';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { WorkspacesController } from '../workspaces/workspaces.controller';
import { WorkspacesService } from '../workspaces/workspaces.service';

const TEST_JWT_SECRET = 'circle-local-api-key-test-secret';
let testOrm: MikroORM<PostgreSqlDriver> | undefined;
let testSchema: string | undefined;

Inject(ApiKeysService)(ApiKeysController, undefined, 0);
Inject(WorkspacesService)(WorkspacesController, undefined, 0);
Reflect.defineMetadata(
  'design:paramtypes',
  [CreateApiKeyDto, String],
  ApiKeysController.prototype,
  'create',
);

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({ secret: TEST_JWT_SECRET }),
  ],
  controllers: [ApiKeysController, WorkspacesController],
  providers: [
    { provide: EntityManager, useFactory: () => testOrm!.em },
    {
      provide: ApiKeysService,
      useFactory: (em: EntityManager) => new ApiKeysService(em),
      inject: [EntityManager],
    },
    {
      provide: WorkspacesService,
      useFactory: (em: EntityManager) => new WorkspacesService(em),
      inject: [EntityManager],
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
      useFactory: (reflector: Reflector, em: EntityManager) =>
        new ApiKeyOrJwtAuthGuard(reflector, em),
      inject: [Reflector, EntityManager],
    },
  ],
})
class ApiKeyTestModule {}

describe('Personal API keys', () => {
  let app: INestApplication;
  const sessions: Record<string, string> = {};

  const call = (method: 'get' | 'post' | 'delete', path: string, token?: string) => {
    const pending = request(app.getHttpServer())[method](`/circle/api${path}`);
    return token ? pending.set('Authorization', `Bearer ${token}`) : pending;
  };

  before(async () => {
    const databaseUrl = process.env.API_KEY_TEST_DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('API_KEY_TEST_DATABASE_URL must point to the local test database');
    }
    const connection = new URL(databaseUrl);
    const databaseName = connection.pathname.slice(1);
    if (
      !['127.0.0.1', 'localhost', '::1'].includes(connection.hostname) ||
      databaseName !== 'circle_test' ||
      connection.username !== 'circle_test'
    ) {
      throw new Error('API key tests only connect to local circle_test as circle_test');
    }

    testSchema = `api_key_test_${randomUUID().replaceAll('-', '')}`;
    testOrm = await MikroORM.init<PostgreSqlDriver>({
      driver: PostgreSqlDriver,
      host: connection.hostname,
      port: Number(connection.port || 5432),
      dbName: databaseName,
      user: connection.username,
      password: decodeURIComponent(connection.password),
      entities: ALL_ENTITIES,
      schema: testSchema,
      allowGlobalContext: true,
      debug: false,
    });
    await testOrm.schema.create();

    const em = testOrm.em.fork();
    const members = ['alice', 'bob'].map(
      (id) => new Member({ id, email: `${id}@example.test`, name: id, role: 'Member' }),
    );
    em.persist(members);
    await em.flush();

    app = await NestFactory.create(ApiKeyTestModule, {
      abortOnError: false,
      logger: ['error'],
    });
    app.setGlobalPrefix('circle/api');
    app.use((_request, _response, next) => RequestContext.create(testOrm!.em, next));
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.listen(0, '127.0.0.1');

    const jwt = app.get(JwtService);
    for (const member of members) {
      sessions[member.id] = jwt.sign({ sub: member.id, email: member.email });
    }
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
  });

  it('authenticates as its owner until it is revoked', async () => {
    const created = await call('post', '/api-keys', sessions.alice).send({
      name: ' Laptop ',
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const { id, key } = created.body;
    assert.match(key, /^circle_[\w-]{43}$/);
    assert.equal(created.body.name, 'Laptop');

    const stored = await testOrm!.em.fork().findOneOrFail(ApiKey, { id });
    assert.equal(stored.memberId, 'alice');
    assert.ok(!JSON.stringify(stored).includes(key), 'the key must not be stored');

    assert.equal((await call('get', '/workspaces', key)).status, 200);

    const list = await call('get', '/api-keys', sessions.alice);
    assert.equal(list.body.length, 1);
    assert.ok(list.body[0].lastUsedAt);
    assert.ok(!JSON.stringify(list.body).includes(key));
    assert.equal('keyHash' in list.body[0], false);

    assert.equal((await call('delete', `/api-keys/${id}`, sessions.alice)).status, 200);
    assert.equal((await call('get', '/workspaces', key)).status, 401);
  });

  it('cannot be managed by another member or by an API key', async () => {
    const created = await call('post', '/api-keys', sessions.alice).send({ name: 'CI' });
    const { id, key } = created.body;

    assert.deepEqual((await call('get', '/api-keys', sessions.bob)).body, []);
    assert.equal((await call('delete', `/api-keys/${id}`, sessions.bob)).status, 404);

    assert.equal((await call('get', '/api-keys', key)).status, 403);
    assert.equal((await call('post', '/api-keys', key).send({ name: 'x' })).status, 403);
    assert.equal((await call('delete', `/api-keys/${id}`, key)).status, 403);
    assert.equal((await call('get', '/workspaces', key)).status, 200);
  });

  it('rejects unknown keys, missing credentials, removed members and blank names', async () => {
    assert.equal((await call('get', '/workspaces', 'circle_unknown')).status, 401);
    assert.equal((await call('get', '/workspaces')).status, 401);
    assert.equal(
      (await call('post', '/api-keys', sessions.bob).send({ name: '  ' })).status,
      400,
    );

    const created = await call('post', '/api-keys', sessions.bob).send({ name: 'Old' });
    await testOrm!.em
      .fork()
      .nativeUpdate(Member, { id: 'bob' }, { deletedAt: new Date() });
    assert.equal((await call('get', '/workspaces', created.body.key)).status, 401);
  });
});
