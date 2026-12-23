import { Entity, Index, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

/** Personal API key. Only a hash is stored; the key itself is shown once on creation. */
@Entity({ tableName: 'api_keys' })
export class ApiKey {
  @PrimaryKey({ type: 'uuid' })
  id: string;

  @Index({ name: 'api_keys_member_id_index' })
  @Property({ type: 'string' })
  memberId: string;

  @Property({ type: 'string', length: 100 })
  name: string;

  @Property({ type: 'string', length: 64, unique: 'api_keys_key_hash_unique' })
  keyHash: string;

  /** First characters of the key, so its owner can tell keys apart. */
  @Property({ type: 'string', length: 20 })
  keyPrefix: string;

  @Property({ type: 'timestamp with time zone', nullable: true })
  lastUsedAt?: Date;

  @Property({ type: 'timestamp with time zone', onCreate: () => new Date() })
  createdAt: Date = new Date();

  constructor(partial?: Partial<ApiKey>) {
    if (partial) Object.assign(this, partial);
  }
}
