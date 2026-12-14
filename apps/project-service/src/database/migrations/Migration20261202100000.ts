import { Migration } from '@mikro-orm/migrations';

/**
 * Splits cycle auto-add into "Active issues & due date" (existing column) and
 * "Completed issues". The old flag also added completed issues, so teams that
 * had it on keep that behaviour through the backfill.
 */
export class Migration20261202100000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `alter table "cycle_settings" add column "auto_add_completed_issues" boolean not null default false;`,
    );
    this.addSql(
      `update "cycle_settings" set "auto_add_completed_issues" = "auto_add_active_issues";`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "cycle_settings" drop column if exists "auto_add_completed_issues";`,
    );
  }
}
