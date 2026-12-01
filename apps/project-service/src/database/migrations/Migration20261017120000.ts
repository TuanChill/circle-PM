import { Migration } from '@mikro-orm/migrations';

export class Migration20261017120000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`
      create table "project_dependencies" (
        "id" uuid not null,
        "blocking_project_id" varchar(255) not null,
        "blocked_project_id" varchar(255) not null,
        "created_at" timestamptz not null default now(),
        constraint "project_dependencies_pkey" primary key ("id"),
        constraint "project_dependencies_blocking_project_fk"
          foreign key ("blocking_project_id") references "projects" ("id") on delete cascade,
        constraint "project_dependencies_blocked_project_fk"
          foreign key ("blocked_project_id") references "projects" ("id") on delete cascade,
        constraint "project_dependencies_no_self_link"
          check ("blocking_project_id" <> "blocked_project_id"),
        constraint "project_dependencies_pair_unique"
          unique ("blocking_project_id", "blocked_project_id")
      );
    `);
    this.addSql(
      `create index "project_dependencies_blocking_project_id_index" on "project_dependencies" ("blocking_project_id");`,
    );
    this.addSql(
      `create index "project_dependencies_blocked_project_id_index" on "project_dependencies" ("blocked_project_id");`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "project_dependencies";`);
  }
}
