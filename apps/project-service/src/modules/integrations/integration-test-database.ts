import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { randomUUID } from 'node:crypto';
import { ALL_ENTITIES } from '../../data-access/all.entity';

/**
 * Creates an isolated schema in the local `circle_test` database for node:test
 * integration tests. Refuses any non-local or non-test database.
 */
export async function createIntegrationTestOrm(): Promise<MikroORM<PostgreSqlDriver>> {
  const databaseUrl = process.env.ISSUE_PERSISTENCE_TEST_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      'ISSUE_PERSISTENCE_TEST_DATABASE_URL must point to the local test database',
    );
  }
  const connection = new URL(databaseUrl);
  const databaseName = connection.pathname.slice(1);
  const localHosts = new Set(['127.0.0.1', 'localhost', '::1']);
  if (
    (connection.protocol !== 'postgres:' && connection.protocol !== 'postgresql:') ||
    !localHosts.has(connection.hostname) ||
    databaseName !== 'circle_test' ||
    decodeURIComponent(connection.username) !== 'circle_test'
  ) {
    throw new Error(
      'Integration tests only connect to the local circle_test database as circle_test',
    );
  }

  const orm = await MikroORM.init<PostgreSqlDriver>({
    driver: PostgreSqlDriver,
    host: connection.hostname,
    port: Number(connection.port || 5432),
    dbName: databaseName,
    user: decodeURIComponent(connection.username),
    password: decodeURIComponent(connection.password),
    entities: ALL_ENTITIES,
    schema: `integration_test_${randomUUID().replaceAll('-', '')}`,
    allowGlobalContext: true,
    debug: false,
  });
  await orm.schema.create();
  return orm;
}

export async function dropIntegrationTestOrm(
  orm: MikroORM<PostgreSqlDriver> | undefined,
): Promise<void> {
  if (!orm) return;
  try {
    const schema = orm.config.get('schema');
    // Dropping the whole isolated schema is atomic and unaffected by parallel test files.
    if (schema)
      await orm.em.getConnection().execute(`drop schema if exists "${schema}" cascade`);
  } finally {
    await orm.close(true);
  }
}
