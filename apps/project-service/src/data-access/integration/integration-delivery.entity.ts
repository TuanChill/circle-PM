import {
  Entity,
  Index,
  PrimaryKey,
  Property,
  Unique,
} from '@mikro-orm/decorators/legacy';
import { v7 } from 'uuid';
import type { IntegrationChannel } from './integration-subscription.entity';

export type IntegrationDeliveryStatus = 'pending' | 'sent' | 'failed' | 'cancelled';

/**
 * One event to one subscription. `(eventId, subscriptionId)` is the idempotency key;
 * lease fields let adapter workers claim, acknowledge, or fail it.
 */
@Entity({ tableName: 'integration_deliveries' })
@Unique({
  name: 'integration_deliveries_event_subscription_unique',
  properties: ['eventId', 'subscriptionId'],
})
@Index({
  name: 'integration_deliveries_claim_index',
  properties: ['channel', 'status', 'subscriptionId', 'createdAt'],
})
export class IntegrationDelivery {
  @PrimaryKey({ type: 'uuid' })
  id: string = v7();

  @Property({ type: 'uuid' })
  eventId: string;

  @Property({ type: 'uuid' })
  subscriptionId: string;

  @Property({ type: 'string' })
  channel: IntegrationChannel;

  /** Copied from the event so bundling needs no join. */
  @Property({ type: 'uuid', nullable: true })
  correlationId?: string | null;

  @Property({ type: 'string', default: 'pending' })
  status: IntegrationDeliveryStatus = 'pending';

  @Property({ type: 'integer', default: 0 })
  attempts = 0;

  @Property({ type: 'timestamp with time zone', nullable: true })
  nextAttemptAt?: Date | null;

  @Property({ type: 'timestamp with time zone', nullable: true })
  leaseUntil?: Date | null;

  @Property({ type: 'string', nullable: true })
  leaseOwner?: string | null;

  @Property({ type: 'timestamp with time zone', nullable: true })
  sentAt?: Date | null;

  @Property({ type: 'string', nullable: true })
  lastErrorCode?: string | null;

  @Property({ type: 'timestamp with time zone', onCreate: () => new Date() })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp with time zone', onUpdate: () => new Date() })
  updatedAt: Date = new Date();

  constructor(partial?: Partial<IntegrationDelivery>) {
    if (partial) Object.assign(this, partial);
  }
}
