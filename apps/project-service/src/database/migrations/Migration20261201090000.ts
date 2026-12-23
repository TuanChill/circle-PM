import { Migration } from '@mikro-orm/migrations';

export class Migration20261201090000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(
      `alter table "notifications" add column "emailed_at" timestamptz null, add column "comment_id" varchar(255) null;`,
    );
    // Mentions created before email delivery existed must not be emailed retroactively.
    this.addSql(
      `update "notifications" set "emailed_at" = "created_at" where "type" = 'mention';`,
    );
    this.addSql(
      `create index "notifications_pending_mention_email_index" on "notifications" ("created_at") where "type" = 'mention' and "emailed_at" is null;`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index if exists "notifications_pending_mention_email_index";`);
    this.addSql(
      `alter table "notifications" drop column if exists "emailed_at", drop column if exists "comment_id";`,
    );
  }
}
