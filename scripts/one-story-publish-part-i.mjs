/**
 * One-shot production publish of Part I draft days (authorized launch).
 * Uses Prisma directly to avoid Next.js server-only import graph.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function scriptureHasContent(scripture) {
  if (!Array.isArray(scripture) || scripture.length === 0) return false;
  return scripture.some((p) => {
    if (!p || typeof p !== "object") return false;
    const text = String(p.text ?? p.passage ?? "").trim();
    const ref = String(p.reference ?? p.ref ?? "").trim();
    return Boolean(text || ref);
  });
}

function requiredPresent(row) {
  const fields = ["title", "lyrics", "thought", "reflection", "response", "prayer"];
  for (const f of fields) {
    if (!String(row[f] ?? "").trim()) return `${f} is required to publish.`;
  }
  if (!scriptureHasContent(row.scripture)) {
    return "At least one Scripture passage is required to publish.";
  }
  return null;
}

async function main() {
  const rows = await prisma.oneStoryDevotion.findMany({ orderBy: { dayNumber: "asc" } });
  const published = [];
  const skipped = [];

  // Validate first, then publish in order outside a long interactive transaction
  // (remote Postgres latency exceeded the default 5s interactive timeout).
  const ready = [];
  let lastOkDay = 0;
  for (const row of rows) {
    if (row.status === "PUBLISHED") {
      skipped.push({ day: row.dayNumber, reason: "Already published." });
      lastOkDay = Math.max(lastOkDay, row.dayNumber);
      continue;
    }
    const issue = requiredPresent(row);
    if (issue) {
      skipped.push({ day: row.dayNumber, reason: issue });
      continue;
    }
    if (row.dayNumber > 1 && lastOkDay !== row.dayNumber - 1 && !ready.includes(row.dayNumber - 1)) {
      const priorPublished = rows.some(
        (r) => r.dayNumber === row.dayNumber - 1 && r.status === "PUBLISHED",
      );
      const priorReady = ready.includes(row.dayNumber - 1);
      if (!priorPublished && !priorReady) {
        skipped.push({
          day: row.dayNumber,
          reason: `Day ${row.dayNumber - 1} is not published.`,
        });
        continue;
      }
    }
    ready.push(row.dayNumber);
    lastOkDay = row.dayNumber;
  }

  const now = new Date();
  for (const dayNumber of ready) {
    const row = rows.find((r) => r.dayNumber === dayNumber);
    await prisma.oneStoryDevotion.update({
      where: { id: row.id },
      data: {
        status: "PUBLISHED",
        publishedAt: row.publishedAt ?? now,
        contentVersion: { increment: 1 },
      },
    });
    published.push(dayNumber);
  }

  const after = await prisma.oneStoryDevotion.groupBy({
    by: ["status"],
    _count: true,
  });
  const part = await prisma.oneStoryPart.findFirst({
    where: { partNumber: 1 },
    select: { status: true, title: true },
  });
  const preserved = {
    readers: await prisma.oneStoryReader.count(),
    journals: await prisma.oneStoryJournalEntry.count(),
    progress: await prisma.oneStoryReaderProgress.count(),
    bookmarks: await prisma.oneStoryReaderBookmark.count(),
  };

  console.log(
    JSON.stringify(
      {
        publishedCount: published.length,
        publishedDays: published,
        skipped,
        after,
        part,
        preserved,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
