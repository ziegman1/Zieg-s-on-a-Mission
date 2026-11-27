-- ONE STORY account management additions (Phase 4E).
-- Additive only. Do NOT apply until explicitly approved.
-- Depends on 20261127010000_add_one_story_readers (sessions table).

-- AlterTable
ALTER TABLE "one_story_reader_sessions" ADD COLUMN "last_seen_at" TIMESTAMPTZ(6);
ALTER TABLE "one_story_reader_sessions" ADD COLUMN "fresh_until" TIMESTAMPTZ(6);
ALTER TABLE "one_story_reader_sessions" ADD COLUMN "user_agent_hint" TEXT;

-- CreateTable
CREATE TABLE "one_story_reader_email_change_challenges" (
    "id" TEXT NOT NULL,
    "reader_id" TEXT NOT NULL,
    "new_email" TEXT NOT NULL,
    "new_email_normalized" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_reader_email_change_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "one_story_reader_email_change_challenges_token_hash_key" ON "one_story_reader_email_change_challenges"("token_hash");

-- CreateIndex
CREATE INDEX "one_story_reader_email_change_challenges_reader_id_created_at_idx" ON "one_story_reader_email_change_challenges"("reader_id", "created_at");

-- CreateIndex
CREATE INDEX "one_story_reader_email_change_challenges_expires_at_idx" ON "one_story_reader_email_change_challenges"("expires_at");

-- AddForeignKey
ALTER TABLE "one_story_reader_email_change_challenges" ADD CONSTRAINT "one_story_reader_email_change_challenges_reader_id_fkey" FOREIGN KEY ("reader_id") REFERENCES "one_story_readers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- NOTE: Journal / progress / bookmark devotionId columns are NOT foreign keys to
-- one_story_devotions. Editorial archive/delete cannot cascade into personal writing.
