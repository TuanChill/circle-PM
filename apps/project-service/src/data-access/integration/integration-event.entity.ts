import { Entity, Index, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { v7 } from 'uuid';
import type { IntegrationScopeType } from './integration-subscription.entity';

/**
 * Snapshot of one activity, written in the same transaction as the activity itself.
 * Only written when at least one subscription wants it; channel adapters render `payload`.
 */
export interface IntegrationEventPayload {
  projectName: string;
  actorName: string;
  /** Human-readable change, e.g. "changed status to Done". */
  summary: string;
  issueIdentifier?: string;
  issueTitle?: string;
  /** Web path relative to the Circle web origin, e.g. "/acme/issue/ENG-1". */
  path: string;
}

@Entity({ tableName: 'integration_events' })
@Index({ name: 'integration_events_created_at_index', properties: ['createdAt'] })
export class IntegrationEvent {
  @PrimaryKey({ type: 'uuid' })
  id: string = v7();

  @Property({ type: 'string' })
  workspaceId: string;

  @Property({ type: 'string' })
  scopeType: IntegrationScopeType = 'project';

  @Property({ type: 'string' })
  scopeId: string;

  @Property({ type: 'string' })
  eventType: string;

  @Property({ type: 'string' })
  actorId: string;

  /** Groups events of one bulk operation so adapters can send a single summary. */
  @Property({ type: 'uuid', nullable: true })
  correlationId?: string | null;

  @Property({ type: 'jsonb' })
  payload: IntegrationEventPayload;

  @Property({ type: 'timestamp with time zone', onCreate: () => new Date() })
  createdAt: Date = new Date();

  constructor(partial?: Partial<IntegrationEvent>) {
    if (partial) Object.assign(this, partial);
  }
}
