-- ONE STORY welcome email ledger (prepared; apply only with owner authorization).
-- Independent of devotion delivery cursor and Eastern one-per-day limits.

CREATE TABLE IF NOT EXISTS "one_story_welcome_deliveries" (
    "id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'QUEUED',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "provider_message_id" TEXT,
    "accepted_at" TIMESTAMPTZ(6),
    "failure_category" TEXT,
    "failure_detail" TEXT,
    "next_retry_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "one_story_welcome_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "one_story_welcome_deliveries_subscription_id_key"
  ON "one_story_welcome_deliveries"("subscription_id");

CREATE UNIQUE INDEX IF NOT EXISTS "one_story_welcome_deliveries_idempotency_key_key"
  ON "one_story_welcome_deliveries"("idempotency_key");

CREATE INDEX IF NOT EXISTS "one_story_welcome_deliveries_state_next_retry_at_idx"
  ON "one_story_welcome_deliveries"("state", "next_retry_at");

DO $$ BEGIN
  ALTER TABLE "one_story_welcome_deliveries"
    ADD CONSTRAINT "one_story_welcome_deliveries_subscription_id_fkey"
    FOREIGN KEY ("subscription_id") REFERENCES "one_story_subscriptions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
