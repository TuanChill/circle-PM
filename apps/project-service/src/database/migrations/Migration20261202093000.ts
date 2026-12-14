import { Migration } from '@mikro-orm/migrations';

/**
 * Records when a project entered a completed status. Existing completed
 * projects are backfilled with their last update time (the best available signal).
 */
export class Migration20261202093000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`alter table "projects" add column "completed_at" timestamptz null;`);
    this.addSql(
      `update "projects" set "completed_at" = "updated_at" where "status_category" = 'completed';`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "projects" drop column if exists "completed_at";`);
  }
}
