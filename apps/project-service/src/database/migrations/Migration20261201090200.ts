import { Migration } from '@mikro-orm/migrations';

/**
 * Mention email delivery columns on notifications.
 * Idempotent: it first shipped as Migration20261201090000, a name dev also used
 * for the integration outbox, so databases may already have these columns.
 */
export class Migration20261201090200 extends Migration {
  override up(): void | Promise<void> {
    // Backfill only when the column is new: mentions created before email delivery
    // existed must not be emailed retroactively, but a rerun must not mark pending
    // mentions as already emailed.
    this.addSql(`
      do $$
      begin
        if not exists (
          select 1 from information_schema.columns
          where table_schema = current_schema()
            and table_name = 'notifications'
            and column_name = 'emailed_at'
        ) then
          alter table "notifications" add column "emailed_at" timestamptz null;
          update "notifications" set "emailed_at" = "created_at" where "type" = 'mention';
        end if;
      end $$;
    `);
    this.addSql(
      `alter table "notifications" add column if not exists "comment_id" varchar(255) null;`,
    );
    this.addSql(
      `create index if not exists "notifications_pending_mention_email_index" on "notifications" ("created_at") where "type" = 'mention' and "emailed_at" is null;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index if exists "notifications_pending_mention_email_index";`);
    this.addSql(
      `alter table "notifications" drop column if exists "emailed_at", drop column if exists "comment_id";`,
    );
  }
}
