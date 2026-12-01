import { Migration } from '@mikro-orm/migrations';

export class Migration20261019120000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`
      create table "initiative_hierarchies" (
        "id" uuid not null,
        "parent_initiative_id" varchar(255) not null,
        "child_initiative_id" varchar(255) not null,
        "created_at" timestamptz not null default now(),
        constraint "initiative_hierarchies_pkey" primary key ("id"),
        constraint "initiative_hierarchies_pair_unique" unique ("parent_initiative_id", "child_initiative_id"),
        constraint "initiative_hierarchies_no_self_link" check ("parent_initiative_id" <> "child_initiative_id"),
        constraint "initiative_hierarchies_parent_initiative_fk" foreign key ("parent_initiative_id") references "initiatives" ("id") on update cascade on delete cascade,
        constraint "initiative_hierarchies_child_initiative_fk" foreign key ("child_initiative_id") references "initiatives" ("id") on update cascade on delete cascade
      );
    `);
    this.addSql(
      `create index "initiative_hierarchies_parent_initiative_id_index" on "initiative_hierarchies" ("parent_initiative_id");`,
    );
    this.addSql(
      `create index "initiative_hierarchies_child_initiative_id_index" on "initiative_hierarchies" ("child_initiative_id");`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "initiative_hierarchies" cascade;`);
  }
}
