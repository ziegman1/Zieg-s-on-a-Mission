/**
 * Read-only ONE STORY DB compatibility audit. No writes.
 * Usage: npx dotenv -e .env.local -- node scripts/one-story-db-readonly-audit.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const expectedPartCols = [
  "id",
  "part_number",
  "title",
  "slug",
  "description",
  "introduction",
  "cover_image_url",
  "cover_image_path",
  "song_title",
  "audio_url",
  "music_video_url",
  "sort_order",
  "status",
  "published_at",
  "created_at",
  "updated_at",
];

const expectedDevCols = [
  "id",
  "part_id",
  "day_number",
  "slug",
  "title",
  "lyrics",
  "thought",
  "scripture",
  "reflection",
  "response",
  "prayer",
  "status",
  "published_at",
  "pdf_url",
  "pdf_path",
  "content_version",
  "created_at",
  "updated_at",
];

async function main() {
  const tables = await prisma.$queryRaw`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name LIKE 'one_story%'
    ORDER BY table_name`;

  const colsParts = await prisma.$queryRaw`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'one_story_parts'
    ORDER BY ordinal_position`;

  const colsDev = await prisma.$queryRaw`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'one_story_devotions'
    ORDER BY ordinal_position`;

  const migrations = await prisma.$queryRaw`
    SELECT migration_name,
           finished_at IS NOT NULL AS finished,
           rolled_back_at IS NOT NULL AS rolled_back
    FROM _prisma_migrations
    WHERE migration_name ILIKE '%one_story%'
       OR migration_name ILIKE '%20261126%'
    ORDER BY started_at`;

  const partStats = await prisma.oneStoryPart.groupBy({ by: ["status"], _count: true });
  const devotionStats = await prisma.oneStoryDevotion.groupBy({
    by: ["status"],
    _count: true,
  });
  const parts = await prisma.oneStoryPart.findMany({
    select: { partNumber: true, title: true, status: true, publishedAt: true },
    orderBy: { partNumber: "asc" },
  });

  const draftCount = await prisma.oneStoryDevotion.count({ where: { status: "DRAFT" } });
  const pubCount = await prisma.oneStoryDevotion.count({ where: { status: "PUBLISHED" } });
  const total = await prisma.oneStoryDevotion.count();

  const partColNames = colsParts.map((c) => c.column_name);
  const devColNames = colsDev.map((c) => c.column_name);

  const report = {
    tables: tables.map((t) => t.table_name),
    partColumns: partColNames,
    devotionColumns: devColNames,
    missingPartCols: expectedPartCols.filter((c) => !partColNames.includes(c)),
    missingDevCols: expectedDevCols.filter((c) => !devColNames.includes(c)),
    extraPartCols: partColNames.filter((c) => !expectedPartCols.includes(c)),
    extraDevCols: devColNames.filter((c) => !expectedDevCols.includes(c)),
    migrations,
    partStats,
    devotionStats,
    parts,
    draftCount,
    pubCount,
    total,
  };

  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
