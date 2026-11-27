-- ONE STORY: parts + sequential daily devotions (additive; no Hub / Mail Suite coupling)

CREATE TYPE "OneStoryPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "one_story_parts" (
    "id" TEXT NOT NULL,
    "part_number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "introduction" TEXT NOT NULL DEFAULT '',
    "cover_image_url" TEXT,
    "cover_image_path" TEXT,
    "song_title" TEXT,
    "audio_url" TEXT,
    "music_video_url" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "OneStoryPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_parts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "one_story_parts_part_number_key" ON "one_story_parts"("part_number");
CREATE UNIQUE INDEX "one_story_parts_slug_key" ON "one_story_parts"("slug");
CREATE INDEX "one_story_parts_status_sort_order_idx" ON "one_story_parts"("status", "sort_order");
CREATE INDEX "one_story_parts_status_part_number_idx" ON "one_story_parts"("status", "part_number");

CREATE TABLE "one_story_devotions" (
    "id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "day_number" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "lyrics" TEXT NOT NULL DEFAULT '',
    "thought" TEXT NOT NULL DEFAULT '',
    "scripture" JSONB NOT NULL DEFAULT '[]',
    "reflection" TEXT NOT NULL DEFAULT '',
    "response" TEXT NOT NULL DEFAULT '',
    "prayer" TEXT NOT NULL DEFAULT '',
    "status" "OneStoryPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(6),
    "pdf_url" TEXT,
    "pdf_path" TEXT,
    "content_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_devotions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "one_story_devotions_day_number_key" ON "one_story_devotions"("day_number");
CREATE UNIQUE INDEX "one_story_devotions_slug_key" ON "one_story_devotions"("slug");
CREATE INDEX "one_story_devotions_part_id_day_number_idx" ON "one_story_devotions"("part_id", "day_number");
CREATE INDEX "one_story_devotions_status_day_number_idx" ON "one_story_devotions"("status", "day_number");
CREATE INDEX "one_story_devotions_status_updated_at_idx" ON "one_story_devotions"("status", "updated_at" DESC);

ALTER TABLE "one_story_devotions"
  ADD CONSTRAINT "one_story_devotions_part_id_fkey"
  FOREIGN KEY ("part_id") REFERENCES "one_story_parts"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
