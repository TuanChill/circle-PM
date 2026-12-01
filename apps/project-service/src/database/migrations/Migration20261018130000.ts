import { Migration } from '@mikro-orm/migrations';

export class Migration20261018130000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`alter table "project_milestones" add column "completed_at" date null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "project_milestones" drop column "completed_at";`);
  }
}
