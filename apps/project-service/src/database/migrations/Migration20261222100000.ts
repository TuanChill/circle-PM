import { Migration } from '@mikro-orm/migrations';

/**
 * Adds per-project ops notes (deployment costs, accounts, domains…) stored as
 * a JSONB list of { id, label, value } rows.
 */
export class Migration20261222100000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `alter table "projects" add column "ops_notes" jsonb not null default '[]'::jsonb;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "projects" drop column if exists "ops_notes";`);
  }
}
