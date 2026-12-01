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
import { Project } from './project.entity';

/** A one-way end-to-start relationship between two projects. */
@Entity({ tableName: 'project_dependencies' })
@Index({ properties: ['blockingProjectId'] })
@Index({ properties: ['blockedProjectId'] })
@Unique({
  name: 'project_dependencies_pair_unique',
  properties: ['blockingProjectId', 'blockedProjectId'],
})
@Check({
  name: 'project_dependencies_no_self_link',
  expression: '"blocking_project_id" <> "blocked_project_id"',
})
export class ProjectDependency {
  @PrimaryKey({ type: 'uuid' })
  id: string = v7();

  @ManyToOne(() => Project, {
    mapToPk: true,
    joinColumn: 'blocking_project_id',
    foreignKeyName: 'project_dependencies_blocking_project_fk',
    deleteRule: 'cascade',
  })
  blockingProjectId: string;

  @ManyToOne(() => Project, {
    mapToPk: true,
    joinColumn: 'blocked_project_id',
    foreignKeyName: 'project_dependencies_blocked_project_fk',
    deleteRule: 'cascade',
  })
  blockedProjectId: string;

  @Property({
    type: 'timestamp with time zone',
    defaultRaw: 'now()',
    onCreate: () => new Date(),
  })
  createdAt: Date = new Date();

  constructor(partial?: Partial<ProjectDependency>) {
    if (partial) Object.assign(this, partial);
  }
}
