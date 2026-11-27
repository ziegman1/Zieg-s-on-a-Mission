-- ONE STORY reader progress + bookmarks (Phase 4D).
-- Additive only. Do NOT apply until explicitly approved.
-- Depends on one_story_readers from 20261127010000_add_one_story_readers.

-- CreateTable
CREATE TABLE "one_story_reader_progress" (
    "id" TEXT NOT NULL,
    "reader_id" TEXT NOT NULL,
    "devotion_id" TEXT NOT NULL,
    "first_opened_at" TIMESTAMPTZ(6),
    "last_opened_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "one_story_reader_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_story_reader_bookmarks" (
    "id" TEXT NOT NULL,
    "reader_id" TEXT NOT NULL,
    "devotion_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_reader_bookmarks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "one_story_reader_progress_reader_id_devotion_id_key" ON "one_story_reader_progress"("reader_id", "devotion_id");

-- CreateIndex
CREATE INDEX "one_story_reader_progress_reader_id_completed_at_idx" ON "one_story_reader_progress"("reader_id", "completed_at");

-- CreateIndex
CREATE INDEX "one_story_reader_progress_devotion_id_idx" ON "one_story_reader_progress"("devotion_id");

-- CreateIndex
CREATE UNIQUE INDEX "one_story_reader_bookmarks_reader_id_devotion_id_key" ON "one_story_reader_bookmarks"("reader_id", "devotion_id");

-- CreateIndex
CREATE INDEX "one_story_reader_bookmarks_reader_id_created_at_idx" ON "one_story_reader_bookmarks"("reader_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "one_story_reader_bookmarks_devotion_id_idx" ON "one_story_reader_bookmarks"("devotion_id");

-- AddForeignKey
ALTER TABLE "one_story_reader_progress" ADD CONSTRAINT "one_story_reader_progress_reader_id_fkey" FOREIGN KEY ("reader_id") REFERENCES "one_story_readers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one_story_reader_bookmarks" ADD CONSTRAINT "one_story_reader_bookmarks_reader_id_fkey" FOREIGN KEY ("reader_id") REFERENCES "one_story_readers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
