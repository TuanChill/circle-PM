import { Migration } from '@mikro-orm/migrations';

/** Records when each issue entered its current status; backfilled from the latest status activity. */
export class Migration20261202090000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`alter table "issues" add column "status_changed_at" timestamptz null;`);
    this.addSql(`
      update "issues" i set "status_changed_at" = coalesce(
        (
          select max(a."created_at") from "issue_activities" a
          where a."issue_identifier" = i."identifier" and a."event" = 'status'
        ),
        i."created_at"
      );
    `);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "issues" drop column if exists "status_changed_at";`);
  }
}
