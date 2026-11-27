-- ONE STORY private encrypted journal entries (Phase 4C).
-- Additive only. Do NOT apply until explicitly approved.
-- Depends on one_story_readers from 20261127010000_add_one_story_readers.

-- CreateTable
CREATE TABLE "one_story_journal_entries" (
    "id" TEXT NOT NULL,
    "reader_id" TEXT NOT NULL,
    "devotion_id" TEXT NOT NULL,
    "ciphertext" BYTEA NOT NULL,
    "nonce" BYTEA NOT NULL,
    "auth_tag" BYTEA NOT NULL,
    "key_version" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "one_story_journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "one_story_journal_entries_reader_id_devotion_id_key" ON "one_story_journal_entries"("reader_id", "devotion_id");

-- CreateIndex
CREATE INDEX "one_story_journal_entries_reader_id_updated_at_idx" ON "one_story_journal_entries"("reader_id", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "one_story_journal_entries_devotion_id_idx" ON "one_story_journal_entries"("devotion_id");

-- AddForeignKey
ALTER TABLE "one_story_journal_entries" ADD CONSTRAINT "one_story_journal_entries_reader_id_fkey" FOREIGN KEY ("reader_id") REFERENCES "one_story_readers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
