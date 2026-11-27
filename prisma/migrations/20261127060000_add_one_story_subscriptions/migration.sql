-- ONE STORY daily subscription enrollment (Phase 5A).
-- Additive only. Do NOT apply until explicitly approved.
-- Does not link to one_story_readers or ZOAM users.
-- Does not activate the daily delivery scheduler.

-- CreateEnum
CREATE TYPE "OneStorySubscriptionStatus" AS ENUM ('PENDING', 'ACTIVE', 'PAUSED', 'UNSUBSCRIBED', 'SUPPRESSED');

-- CreateTable
CREATE TABLE "one_story_subscriptions" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_normalized" TEXT NOT NULL,
    "first_name" TEXT,
    "status" "OneStorySubscriptionStatus" NOT NULL DEFAULT 'PENDING',
    "consent_at" TIMESTAMPTZ(6),
    "consent_source" TEXT,
    "consent_version" TEXT,
    "consent_wording" TEXT,
    "confirmed_at" TIMESTAMPTZ(6),
    "next_day_number" INTEGER NOT NULL DEFAULT 1,
    "last_delivered_day" INTEGER,
    "last_delivered_at" TIMESTAMPTZ(6),
    "next_eligible_at" TIMESTAMPTZ(6),
    "paused_at" TIMESTAMPTZ(6),
    "unsubscribed_at" TIMESTAMPTZ(6),
    "suppressed_at" TIMESTAMPTZ(6),
    "suppress_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "one_story_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_story_subscription_confirm_challenges" (
    "id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "request_ip_hash" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_subscription_confirm_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_story_subscription_manage_tokens" (
    "id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_subscription_manage_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "one_story_subscriptions_email_normalized_key" ON "one_story_subscriptions"("email_normalized");
CREATE INDEX "one_story_subscriptions_status_next_eligible_at_idx" ON "one_story_subscriptions"("status", "next_eligible_at");
CREATE INDEX "one_story_subscriptions_status_next_day_number_idx" ON "one_story_subscriptions"("status", "next_day_number");
CREATE INDEX "one_story_subscriptions_created_at_idx" ON "one_story_subscriptions"("created_at");

CREATE UNIQUE INDEX "one_story_subscription_confirm_challenges_token_hash_key" ON "one_story_subscription_confirm_challenges"("token_hash");
CREATE INDEX "one_story_subscription_confirm_challenges_subscription_id_created_at_idx" ON "one_story_subscription_confirm_challenges"("subscription_id", "created_at");
CREATE INDEX "one_story_subscription_confirm_challenges_expires_at_idx" ON "one_story_subscription_confirm_challenges"("expires_at");

CREATE UNIQUE INDEX "one_story_subscription_manage_tokens_token_hash_key" ON "one_story_subscription_manage_tokens"("token_hash");
CREATE INDEX "one_story_subscription_manage_tokens_subscription_id_purpose_created_at_idx" ON "one_story_subscription_manage_tokens"("subscription_id", "purpose", "created_at");
CREATE INDEX "one_story_subscription_manage_tokens_expires_at_idx" ON "one_story_subscription_manage_tokens"("expires_at");

-- AddForeignKey
ALTER TABLE "one_story_subscription_confirm_challenges" ADD CONSTRAINT "one_story_subscription_confirm_challenges_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "one_story_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "one_story_subscription_manage_tokens" ADD CONSTRAINT "one_story_subscription_manage_tokens_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "one_story_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- NOTE: No FK to one_story_readers / users. Subscription consent is independent of reader accounts.
-- NOTE: WAITING_FOR_CONTENT is a delivery readiness condition (cursor past published days), not a consent status.
