import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
// oxlint-disable-next-line import/no-unassigned-import -- entity decorators require reflect metadata.
import 'reflect-metadata';
import { UpdateProjectTelegramSubscriptionDto } from './dto/update-project-telegram-subscription.dto';
import { publishIntegrationEvent } from './integration-event-publisher';
import { IntegrationLinkCodeService } from './integration-link-code.service';
import {
  createIntegrationTestOrm,
  dropIntegrationTestOrm,
} from './integration-test-database';
import {
  seedIntegrationFixtures,
  telegramSubscription,
} from './integration-test-fixtures';
import { ProjectTelegramIntegrationService } from './project-telegram-integration.service';
import {
  IntegrationDelivery,
  IntegrationEvent,
  IntegrationLinkCode,
  IntegrationSubscription,
  Member,
  Project,
  TeamMember,
  WorkspaceMember,
} from '../../data-access';
import { WorkspacesService } from '../workspaces/workspaces.service';

const config = {
  get: (key: string) =>
    key === 'app.telegramBotUsername' ? 'circle_test_bot' : undefined,
} as ConfigService;

describe('Project Telegram integration management', () => {
  let orm: MikroORM<PostgreSqlDriver> | undefined;
  const db = () => {
    if (!orm) throw new Error('Test database is not initialized');
    return orm;
  };
  const service = () => {
    const em = db().em.fork();
    return new ProjectTelegramIntegrationService(
      em,
      new WorkspacesService(em),
      new IntegrationLinkCodeService(em),
      config,
    );
  };

  before(async () => {
    orm = await createIntegrationTestOrm();
    const em = orm.em.fork();
    await seedIntegrationFixtures(em);
    const member = (id: string) =>
      new Member({ id, email: `${id}@example.test`, name: id, role: 'Member' });
    em.persist([
      member('member-admin'),
      member('member-lead'),
      member('member-plain'),
      member('member-project-lead'),
      new WorkspaceMember({
        id: 'wm-admin',
        workspaceId: 'workspace-a',
        memberId: 'member-admin',
        role: 'Admin',
      }),
      ...['member-lead', 'member-plain', 'member-project-lead'].map(
        (memberId) =>
          new WorkspaceMember({
            id: `wm-${memberId}`,
            workspaceId: 'workspace-a',
            memberId,
            role: 'Member',
          }),
      ),
      new TeamMember({ teamId: 'team-a', memberId: 'member-lead', role: 'lead' }),
      new TeamMember({ teamId: 'team-a', memberId: 'member-plain', role: 'member' }),
      new TeamMember({
        teamId: 'team-a',
        memberId: 'member-project-lead',
        role: 'member',
      }),
    ]);
    await em.flush();
    await em.nativeUpdate(
      Project,
      { id: 'project-a' },
      { leadId: 'member-project-lead' },
    );
  });

  beforeEach(async () => {
    const em = db().em.fork();
    await em.nativeDelete(IntegrationDelivery, {});
    await em.nativeDelete(IntegrationEvent, {});
    await em.nativeDelete(IntegrationSubscription, {});
    await em.nativeDelete(IntegrationLinkCode, {});
  });

  after(async () => {
    await dropIntegrationTestOrm(orm);
  });

  it('lets owners, admins, team leads and the project lead manage; others only read', async () => {
    for (const actor of [
      'member-owner',
      'member-admin',
      'member-lead',
      'member-project-lead',
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- each actor is checked independently
      const linkCode = await service().createLinkCode('project-a', actor);
      assert.match(linkCode.code, /^[A-Z2-9]{8}$/, actor);
      assert.equal(linkCode.command, `/link ${linkCode.code}`);
      assert.equal(linkCode.botUsername, 'circle_test_bot');
    }

    const view = await service().list('project-a', 'member-plain');
    assert.equal(view.canManage, false);
    assert.ok(view.defaultEventFilter.includes('issue.commented'));
    await assert.rejects(service().createLinkCode('project-a', 'member-plain'), {
      status: 403,
    });
  });

  it('hides projects from members of other workspaces', async () => {
    await assert.rejects(service().list('project-b', 'member-admin'), { status: 404 });
    await assert.rejects(service().createLinkCode('project-b', 'member-lead'), {
      status: 404,
    });
  });

  it('rejects subscriptions that belong to another project', async () => {
    const em = db().em.fork();
    const foreign = telegramSubscription('b');
    em.persist(foreign);
    await em.flush();
    await assert.rejects(
      service().update('project-a', foreign.id, 'member-owner', { status: 'disabled' }),
      { status: 404 },
    );
    await assert.rejects(service().remove('project-a', foreign.id, 'member-owner'), {
      status: 404,
    });
  });

  it('updates the filter, cancels the backlog on disable, and re-enables', async () => {
    const em = db().em.fork();
    const subscription = telegramSubscription('a', {
      status: 'needs_config',
      lastErrorCode: '403',
    });
    em.persist(subscription);
    await em.flush();

    const enabled = await service().update('project-a', subscription.id, 'member-lead', {
      status: 'active',
      eventFilter: ['issue.created'],
    });
    assert.equal(enabled.status, 'active');
    assert.equal(enabled.lastErrorCode, null);
    assert.deepEqual(enabled.eventFilter, ['issue.created']);

    const publishEm = db().em.fork();
    await publishIntegrationEvent(publishEm, {
      projectId: 'project-a',
      eventType: 'issue.created',
      actorId: 'member-owner',
      summary: 'created this issue',
      issue: { identifier: 'A-1', title: 'Issue in project a' },
    });
    await publishEm.flush();

    await service().update('project-a', subscription.id, 'member-lead', {
      status: 'disabled',
    });
    const [delivery] = await db().em.fork().find(IntegrationDelivery, {});
    assert.equal(delivery.status, 'cancelled');

    await service().remove('project-a', subscription.id, 'member-owner');
    assert.equal(await db().em.fork().count(IntegrationSubscription, {}), 0);
  });

  it('rate limits link codes per project', async () => {
    for (let index = 0; index < 10; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- sequential to count codes
      await service().createLinkCode('project-a', 'member-owner');
    }
    await assert.rejects(service().createLinkCode('project-a', 'member-owner'), {
      status: 429,
    });
  });

  it('validates event filters against the catalog', async () => {
    const invalid = plainToInstance(UpdateProjectTelegramSubscriptionDto, {
      eventFilter: ['issue.created', 'issue.deleted'],
      status: 'needs_config',
    });
    const errors = await validate(invalid);
    assert.deepEqual(errors.map((error) => error.property).sort(), [
      'eventFilter',
      'status',
    ]);

    const valid = plainToInstance(UpdateProjectTelegramSubscriptionDto, {
      eventFilter: ['issue.created'],
    });
    assert.equal((await validate(valid)).length, 0);
  });
});
