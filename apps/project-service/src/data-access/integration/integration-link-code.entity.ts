import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { v7 } from 'uuid';
import type {
  IntegrationChannel,
  IntegrationScopeType,
} from './integration-subscription.entity';

/** One-time code an admin posts in a chat (`/link CODE`) to bind it to a scope. */
@Entity({ tableName: 'integration_link_codes' })
export class IntegrationLinkCode {
  @PrimaryKey({ type: 'uuid' })
  id: string = v7();

  /** sha256 of the plaintext code; the plaintext is shown once and never stored. */
  @Property({ type: 'string', unique: true })
  codeHash: string;

  @Property({ type: 'string' })
  workspaceId: string;

  @Property({ type: 'string' })
  scopeType: IntegrationScopeType = 'project';

  @Property({ type: 'string' })
  scopeId: string;

  @Property({ type: 'string' })
  channel: IntegrationChannel;

  @Property({ type: 'timestamp with time zone' })
  expiresAt: Date;

  @Property({ type: 'timestamp with time zone', nullable: true })
  usedAt?: Date | null;

  @Property({ type: 'string' })
  createdBy: string;

  @Property({ type: 'timestamp with time zone', onCreate: () => new Date() })
  createdAt: Date = new Date();

  constructor(partial?: Partial<IntegrationLinkCode>) {
    if (partial) Object.assign(this, partial);
  }
}
