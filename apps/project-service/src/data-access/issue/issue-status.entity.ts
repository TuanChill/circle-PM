import { Entity, Index, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { raw } from '@mikro-orm/postgresql';

export type IssueStatusCategory =
  | 'triage'
  | 'backlog'
  | 'unstarted'
  | 'started'
  | 'completed'
  | 'canceled';

@Entity({ tableName: 'issue_statuses' })
@Index({ properties: ['teamId', 'category', 'position'] })
@Index({
  name: 'issue_statuses_team_id_name_unique',
  expression: (columns, table, indexName) =>
    raw('create unique index ?? on ?? (??, lower(??))', [
      indexName,
      table,
      columns.teamId,
      columns.name,
    ]),
})
export class IssueStatus {
  @PrimaryKey({ type: 'string' })
  teamId: string;

  @PrimaryKey({ type: 'string' })
  id: string;

  @Property({ type: 'string' })
  name: string;

  @Property({ type: 'text', nullable: true })
  description?: string;

  @Property({ type: 'string' })
  color: string;

  @Property({ type: 'string' })
  category: IssueStatusCategory;

  @Property({ type: 'integer', default: 0 })
  position: number;

  @Property({ type: 'boolean', default: false })
  isDefault = false;

  @Property({ type: 'timestamp with time zone', onCreate: () => new Date() })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp with time zone', onUpdate: () => new Date() })
  updatedAt: Date = new Date();

  constructor(partial?: Partial<IssueStatus>) {
    if (partial) Object.assign(this, partial);
  }
}
