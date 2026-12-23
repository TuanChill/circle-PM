import { Migration } from '@mikro-orm/migrations';

/** Personal API keys, stored as hashes, used by the hosted MCP server. */
export class Migration20261223090000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`
      create table "api_keys" (
        "id" uuid not null,
        "member_id" varchar(255) not null,
        "name" varchar(100) not null,
        "key_hash" varchar(64) not null,
        "key_prefix" varchar(20) not null,
        "last_used_at" timestamptz null,
        "created_at" timestamptz not null,
        constraint "api_keys_pkey" primary key ("id"),
        constraint "api_keys_key_hash_unique" unique ("key_hash")
      );
    `);
    this.addSql(`create index "api_keys_member_id_index" on "api_keys" ("member_id");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "api_keys" cascade;`);
  }
}
