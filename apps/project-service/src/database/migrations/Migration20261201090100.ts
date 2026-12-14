import { Migration } from '@mikro-orm/migrations';

/**
 * Channel-agnostic integration outbox: subscriptions, events, deliveries, link codes.
 * Idempotent: it first shipped as Migration20261201090000, a name main also used
 * for the mention-email migration, so databases may already have these tables.
 */
export class Migration20261201090100 extends Migration {
  override up(): void | Promise<void> {
    this.addSql(`
      create table if not exists "integration_subscriptions" (
        "id" uuid not null,
        "workspace_id" varchar(255) not null,
        "scope_type" varchar(255) not null default 'project',
        "scope_id" varchar(255) not null,
        "channel" varchar(255) not null,
        "destination_id" varchar(255) not null,
        "destination_name" text null,
        "event_filter" jsonb not null,
        "status" varchar(255) not null default 'active',
        "last_error_code" varchar(255) null,
        "created_by" varchar(255) not null,
        "created_at" timestamptz not null,
        "updated_at" timestamptz not null,
        constraint "integration_subscriptions_pkey" primary key ("id"),
        constraint "integration_subscriptions_destination_unique" unique ("channel", "scope_type", "scope_id", "destination_id")
      );
    `);
    this.addSql(
      `create index if not exists "integration_subscriptions_scope_status_index" on "integration_subscriptions" ("scope_type", "scope_id", "status");`,
    );

    this.addSql(`
      create table if not exists "integration_events" (
        "id" uuid not null,
        "workspace_id" varchar(255) not null,
        "scope_type" varchar(255) not null default 'project',
        "scope_id" varchar(255) not null,
        "event_type" varchar(255) not null,
        "actor_id" varchar(255) not null,
        "correlation_id" uuid null,
        "payload" jsonb not null,
        "created_at" timestamptz not null,
        constraint "integration_events_pkey" primary key ("id")
      );
    `);
    this.addSql(
      `create index if not exists "integration_events_created_at_index" on "integration_events" ("created_at");`,
    );

    this.addSql(`
      create table if not exists "integration_deliveries" (
        "id" uuid not null,
        "event_id" uuid not null,
        "subscription_id" uuid not null,
        "channel" varchar(255) not null,
        "correlation_id" uuid null,
        "status" varchar(255) not null default 'pending',
        "attempts" integer not null default 0,
        "next_attempt_at" timestamptz null,
        "lease_until" timestamptz null,
        "lease_owner" varchar(255) null,
        "sent_at" timestamptz null,
        "last_error_code" varchar(255) null,
        "created_at" timestamptz not null,
        "updated_at" timestamptz not null,
        constraint "integration_deliveries_pkey" primary key ("id"),
        constraint "integration_deliveries_event_subscription_unique" unique ("event_id", "subscription_id")
      );
    `);
    this.addSql(
      `create index if not exists "integration_deliveries_claim_index" on "integration_deliveries" ("channel", "status", "subscription_id", "created_at");`,
    );

    this.addSql(`
      create table if not exists "integration_link_codes" (
        "id" uuid not null,
        "code_hash" varchar(255) not null,
        "workspace_id" varchar(255) not null,
        "scope_type" varchar(255) not null default 'project',
        "scope_id" varchar(255) not null,
        "channel" varchar(255) not null,
        "expires_at" timestamptz not null,
        "used_at" timestamptz null,
        "created_by" varchar(255) not null,
        "created_at" timestamptz not null,
        constraint "integration_link_codes_pkey" primary key ("id"),
        constraint "integration_link_codes_code_hash_unique" unique ("code_hash")
      );
    `);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "integration_link_codes" cascade;`);
    this.addSql(`drop table if exists "integration_deliveries" cascade;`);
    this.addSql(`drop table if exists "integration_events" cascade;`);
    this.addSql(`drop table if exists "integration_subscriptions" cascade;`);
  }
}
