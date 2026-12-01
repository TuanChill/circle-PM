import {
  Check,
  Entity,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
  Unique,
} from '@mikro-orm/decorators/legacy';
import { v7 } from 'uuid';
import { Initiative } from './initiative.entity';

/** A workspace-scoped parent/child relationship between initiatives. */
@Entity({ tableName: 'initiative_hierarchies' })
@Index({ properties: ['parentInitiativeId'] })
@Index({ properties: ['childInitiativeId'] })
@Unique({
  name: 'initiative_hierarchies_pair_unique',
  properties: ['parentInitiativeId', 'childInitiativeId'],
})
@Check({
  name: 'initiative_hierarchies_no_self_link',
  expression: '"parent_initiative_id" <> "child_initiative_id"',
})
export class InitiativeHierarchy {
  @PrimaryKey({ type: 'uuid' })
  id: string = v7();

  @ManyToOne(() => Initiative, {
    mapToPk: true,
    joinColumn: 'parent_initiative_id',
    foreignKeyName: 'initiative_hierarchies_parent_initiative_fk',
    deleteRule: 'cascade',
  })
  parentInitiativeId: string;

  @ManyToOne(() => Initiative, {
    mapToPk: true,
    joinColumn: 'child_initiative_id',
    foreignKeyName: 'initiative_hierarchies_child_initiative_fk',
    deleteRule: 'cascade',
  })
  childInitiativeId: string;

  @Property({
    type: 'timestamp with time zone',
    defaultRaw: 'now()',
    onCreate: () => new Date(),
  })
  createdAt: Date = new Date();

  constructor(partial?: Partial<InitiativeHierarchy>) {
    if (partial) Object.assign(this, partial);
  }
}
