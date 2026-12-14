import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

/** Personal workflow automation preferences (one row per workspace member). */
@Entity({ tableName: 'member_preferences' })
export class MemberPreference {
  @PrimaryKey({ type: 'string' })
  memberId: string;

  /** Assign newly created issues to their creator when no assignee is chosen. */
  @Property({ type: 'boolean', default: false })
  autoAssignOnCreate = false;

  /** Assign an unassigned issue to the member who moves it into a started status. */
  @Property({ type: 'boolean', default: false })
  autoAssignOnStart = false;

  @Property({ type: 'timestamp with time zone', onCreate: () => new Date() })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp with time zone', onUpdate: () => new Date() })
  updatedAt: Date = new Date();

  constructor(partial?: Partial<MemberPreference>) {
    if (partial) Object.assign(this, partial);
  }
}
