import { EntityManager, type FlushMode } from '@mikro-orm/core';
import type { IntegrationEventType } from './integration-event-catalog';
import {
  IntegrationDelivery,
  IntegrationEvent,
  IntegrationEventPayload,
  IntegrationSubscription,
  Member,
  Project,
  Team,
  Workspace,
} from '../../data-access';

/**
 * Lookups must not auto-flush: the caller's pending activity would otherwise be
 * committed on its own before the event, breaking the outbox guarantee.
 */
// Literal of `FlushMode.COMMIT`: unit tests mock `@mikro-orm/core`, so the enum value is
// not available at runtime there.
const NO_FLUSH = { flushMode: 'commit' as FlushMode } as const;

export interface PublishIntegrationEventInput {
  /** Project the activity belongs to; activities outside a project are not published. */
  projectId: string | null | undefined;
  eventType: IntegrationEventType;
  actorId: string;
  summary: string;
  issue?: { identifier: string; title: string };
  /** Bulk operation id from the web client, used to bundle messages. */
  correlationId?: string | null;
}

/**
 * Persists one integration event plus a delivery per matching active subscription.
 * Only calls `persist`: the caller's flush/transaction commits it together with the
 * activity, so an activity and its notifications are never committed separately.
 * Returns the number of deliveries queued.
 */
export async function publishIntegrationEvent(
  em: EntityManager,
  input: PublishIntegrationEventInput,
): Promise<number> {
  if (!input.projectId) return 0;

  const subscriptions = await em.find(
    IntegrationSubscription,
    {
      scopeType: 'project',
      scopeId: input.projectId,
      status: 'active',
    },
    NO_FLUSH,
  );
  const wanted = subscriptions.filter((subscription) =>
    subscription.eventFilter.includes(input.eventType),
  );
  if (wanted.length === 0) return 0;

  const project = await em.findOne(Project, { id: input.projectId }, NO_FLUSH);
  if (!project) return 0;
  const team = await em.findOne(Team, { id: project.teamId }, NO_FLUSH);
  const workspaceId = team?.workspaceId;
  if (!workspaceId) return 0;

  // Defense in depth: a subscription can only receive events of its own workspace.
  const recipients = wanted.filter(
    (subscription) => subscription.workspaceId === workspaceId,
  );
  if (recipients.length === 0) return 0;

  const [workspace, actor] = await Promise.all([
    em.findOne(Workspace, { id: workspaceId }, NO_FLUSH),
    em.findOne(Member, { id: input.actorId }, NO_FLUSH),
  ]);
  const workspacePath = `/${workspace?.slug ?? workspaceId}`;
  const payload: IntegrationEventPayload = {
    projectName: project.name,
    actorName: actor?.name || 'Someone',
    summary: input.summary,
    path: input.issue
      ? `${workspacePath}/issue/${input.issue.identifier}`
      : `${workspacePath}/project/${project.id}/overview`,
    ...(input.issue
      ? { issueIdentifier: input.issue.identifier, issueTitle: input.issue.title }
      : {}),
  };

  const event = new IntegrationEvent({
    workspaceId,
    scopeType: 'project',
    scopeId: project.id,
    eventType: input.eventType,
    actorId: input.actorId,
    correlationId: input.correlationId ?? null,
    payload,
  });
  em.persist(event);
  for (const subscription of recipients) {
    em.persist(
      new IntegrationDelivery({
        eventId: event.id,
        subscriptionId: subscription.id,
        channel: subscription.channel,
        correlationId: event.correlationId,
      }),
    );
  }
  return recipients.length;
}
