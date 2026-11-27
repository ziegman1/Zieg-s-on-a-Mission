-- ONE STORY automated delivery ledger (Phase 5B).
-- Additive only. Do NOT apply until explicitly approved.
-- Does not activate cron or live Resend webhooks.

-- CreateEnum
CREATE TYPE "OneStoryDeliveryState" AS ENUM (
  'QUEUED',
  'PROCESSING',
  'ACCEPTED',
  'DELIVERED',
  'RETRYABLE_FAILURE',
  'PERMANENT_FAILURE',
  'AMBIGUOUS',
  'CANCELLED'
);

-- CreateTable
CREATE TABLE "one_story_devotional_deliveries" (
    "id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "devotion_id" TEXT NOT NULL,
    "day_number" INTEGER NOT NULL,
    "intended_eastern_date" TEXT NOT NULL,
    "state" "OneStoryDeliveryState" NOT NULL DEFAULT 'QUEUED',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "idempotency_key" TEXT NOT NULL,
    "provider_message_id" TEXT,
    "claimed_at" TIMESTAMPTZ(6),
    "lease_expires_at" TIMESTAMPTZ(6),
    "provider_accepted_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "failure_category" TEXT,
    "failure_detail" TEXT,
    "next_retry_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "one_story_devotional_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "one_story_delivery_scheduler_runs" (
    "id" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "finished_at" TIMESTAMPTZ(6),
    "success" BOOLEAN NOT NULL DEFAULT false,
    "claimed" INTEGER NOT NULL DEFAULT 0,
    "accepted" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "ambiguous" INTEGER NOT NULL DEFAULT 0,
    "duration_ms" INTEGER,
    "error_summary" TEXT,
    "simulated" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_delivery_scheduler_runs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "one_story_resend_webhook_events" (
    "id" TEXT NOT NULL,
    "provider_event_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "provider_message_id" TEXT,
    "processed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_resend_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "one_story_devotional_deliveries_idempotency_key_key" ON "one_story_devotional_deliveries"("idempotency_key");
CREATE UNIQUE INDEX "one_story_devotional_deliveries_subscription_id_day_number_key" ON "one_story_devotional_deliveries"("subscription_id", "day_number");
CREATE INDEX "one_story_devotional_deliveries_state_next_retry_at_idx" ON "one_story_devotional_deliveries"("state", "next_retry_at");
CREATE INDEX "one_story_devotional_deliveries_state_lease_expires_at_idx" ON "one_story_devotional_deliveries"("state", "lease_expires_at");
CREATE INDEX "one_story_devotional_deliveries_intended_eastern_date_state_idx" ON "one_story_devotional_deliveries"("intended_eastern_date", "state");
CREATE INDEX "one_story_devotional_deliveries_provider_message_id_idx" ON "one_story_devotional_deliveries"("provider_message_id");
CREATE INDEX "one_story_devotional_deliveries_subscription_id_state_idx" ON "one_story_devotional_deliveries"("subscription_id", "state");

CREATE INDEX "one_story_delivery_scheduler_runs_started_at_idx" ON "one_story_delivery_scheduler_runs"("started_at" DESC);

CREATE UNIQUE INDEX "one_story_resend_webhook_events_provider_event_id_key" ON "one_story_resend_webhook_events"("provider_event_id");
CREATE INDEX "one_story_resend_webhook_events_provider_message_id_idx" ON "one_story_resend_webhook_events"("provider_message_id");
CREATE INDEX "one_story_resend_webhook_events_created_at_idx" ON "one_story_resend_webhook_events"("created_at");

-- AddForeignKey
ALTER TABLE "one_story_devotional_deliveries" ADD CONSTRAINT "one_story_devotional_deliveries_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "one_story_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- NOTE: devotionId is NOT a FK to one_story_devotions — editorial archive must not cascade into delivery history.
-- NOTE: Cursor advances only on ACCEPTED (provider accepted the send). DELIVERED is webhook confirmation only.
-- NOTE: Exactly-once inbox delivery is NOT claimed; exactly-once logical attempt is protected by unique (subscription_id, day_number) + idempotency_key.
