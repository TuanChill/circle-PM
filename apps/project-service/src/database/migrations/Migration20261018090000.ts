import { Migration } from '@mikro-orm/migrations';

export class Migration20261018090000 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`alter table "project_milestones" add column "description" text null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "project_milestones" drop column "description";`);
  }
}
