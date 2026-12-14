import { Migration } from '@mikro-orm/migrations';

/** Personal workflow automation preferences (auto-assign on create / on start). */
export class Migration20261201120000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`
      create table "member_preferences" (
        "member_id" varchar(255) not null,
        "auto_assign_on_create" boolean not null default false,
        "auto_assign_on_start" boolean not null default false,
        "created_at" timestamptz not null,
        "updated_at" timestamptz not null,
        constraint "member_preferences_pkey" primary key ("member_id")
      );
    `);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "member_preferences" cascade;`);
  }
}
