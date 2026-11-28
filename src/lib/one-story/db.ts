import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { OneStoryPublicationStatus as PrismaStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { defaultDevotionSlug, defaultPartSlug, isValidOneStorySlug } from "./slug";
import { normalizeScripturePassages } from "./scripture";
import { sanitizeOneStoryPlainField } from "./sanitize";
import { resolveDevotionUpdateInput } from "./resolve-published-update";
import {
  normalizeDevotionFields,
  validateDevotionInput,
  validatePartInput,
} from "./validation";
import type {
  OneStoryDashboardStats,
  OneStoryDevotionInput,
  OneStoryDevotionRecord,
  OneStoryPartInput,
  OneStoryPartRecord,
  OneStoryPublicationStatus,
} from "./types";

function requireDatabaseUrl(): void {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("DATABASE_URL is not configured.");
  }
}

function toPartRecord(row: {
  id: string;
  partNumber: number;
  title: string;
  slug: string;
  description: string;
  introduction: string;
  coverImageUrl: string | null;
  coverImagePath: string | null;
  songTitle: string | null;
  audioUrl: string | null;
  musicVideoUrl: string | null;
  sortOrder: number;
  status: PrismaStatus;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: { devotions: number };
}): OneStoryPartRecord {
  return {
    id: row.id,
    partNumber: row.partNumber,
    title: row.title,
    slug: row.slug,
    description: row.description,
    introduction: row.introduction,
    coverImageUrl: row.coverImageUrl,
    coverImagePath: row.coverImagePath,
    songTitle: row.songTitle,
    audioUrl: row.audioUrl,
    musicVideoUrl: row.musicVideoUrl,
    sortOrder: row.sortOrder,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    devotionCount: row._count?.devotions,
  };
}

function toDevotionRecord(row: {
  id: string;
  partId: string;
  dayNumber: number;
  slug: string;
  title: string;
  lyrics: string;
  thought: string;
  scripture: unknown;
  reflection: string;
  response: string;
  prayer: string;
  status: PrismaStatus;
  publishedAt: Date | null;
  pdfUrl: string | null;
  pdfPath: string | null;
  contentVersion: number;
  createdAt: Date;
  updatedAt: Date;
  part?: {
    id: string;
    partNumber: number;
    title: string;
    slug: string;
    status: PrismaStatus;
  } | null;
}): OneStoryDevotionRecord {
  return {
    id: row.id,
    partId: row.partId,
    dayNumber: row.dayNumber,
    slug: row.slug,
    title: row.title,
    lyrics: row.lyrics,
    thought: row.thought,
    scripture: normalizeScripturePassages(row.scripture),
    reflection: row.reflection,
    response: row.response,
    prayer: row.prayer,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    pdfUrl: row.pdfUrl,
    pdfPath: row.pdfPath,
    contentVersion: row.contentVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    part: row.part
      ? {
          id: row.part.id,
          partNumber: row.part.partNumber,
          title: row.part.title,
          slug: row.part.slug,
          status: row.part.status,
        }
      : undefined,
  };
}

async function ensureUniquePartSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = isValidOneStorySlug(base) ? base : defaultPartSlug(1, base);
  let n = 0;
  while (true) {
    const existing = await prisma.oneStoryPart.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || (excludeId && existing.id === excludeId)) return candidate;
    n += 1;
    candidate = `${base.slice(0, 100)}-${n}`;
  }
}

async function ensureUniqueDevotionSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = isValidOneStorySlug(base) ? base : `day-${base}`;
  let n = 0;
  while (true) {
    const existing = await prisma.oneStoryDevotion.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || (excludeId && existing.id === excludeId)) return candidate;
    n += 1;
    candidate = `${base.slice(0, 100)}-${n}`;
  }
}

function resolvePublishedAt(
  status: OneStoryPublicationStatus,
  publishedAtIso: string | null | undefined,
  previous: Date | null,
): Date | null {
  if (status !== "PUBLISHED") return null;
  if (publishedAtIso?.trim()) {
    const d = new Date(publishedAtIso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return previous ?? new Date();
}

export async function getOneStoryDashboardStats(): Promise<OneStoryDashboardStats> {
  noStore();
  requireDatabaseUrl();
  const [totalParts, publishedParts, totalDevotions, publishedDevotions, draftDevotions, maxDay, recent] =
    await Promise.all([
      prisma.oneStoryPart.count(),
      prisma.oneStoryPart.count({ where: { status: "PUBLISHED" } }),
      prisma.oneStoryDevotion.count(),
      prisma.oneStoryDevotion.count({ where: { status: "PUBLISHED" } }),
      prisma.oneStoryDevotion.count({ where: { status: "DRAFT" } }),
      prisma.oneStoryDevotion.aggregate({ _max: { dayNumber: true } }),
      prisma.oneStoryDevotion.findMany({
        orderBy: { updatedAt: "desc" },
        take: 8,
        include: {
          part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
        },
      }),
    ]);

  return {
    totalParts,
    publishedParts,
    totalDevotions,
    publishedDevotions,
    draftDevotions,
    nextDayNumber: (maxDay._max.dayNumber ?? 0) + 1,
    recentlyEdited: recent.map(toDevotionRecord),
  };
}

export async function listPartsForAdmin(): Promise<OneStoryPartRecord[]> {
  noStore();
  requireDatabaseUrl();
  const rows = await prisma.oneStoryPart.findMany({
    orderBy: [{ sortOrder: "asc" }, { partNumber: "asc" }],
    include: { _count: { select: { devotions: true } } },
  });
  return rows.map(toPartRecord);
}

export async function listPublishedParts(): Promise<OneStoryPartRecord[]> {
  noStore();
  requireDatabaseUrl();
  const rows = await prisma.oneStoryPart.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { partNumber: "asc" }],
    include: {
      _count: {
        select: {
          // Public catalog must never count unpublished devotionals.
          devotions: { where: { status: "PUBLISHED" } },
        },
      },
    },
  });
  return rows.map((row) => {
    const record = toPartRecord(row);
    return {
      ...record,
      publishedDevotionCount: row._count.devotions,
      devotionCount: row._count.devotions,
    };
  });
}

export async function getPartById(id: string): Promise<OneStoryPartRecord | null> {
  noStore();
  requireDatabaseUrl();
  const row = await prisma.oneStoryPart.findUnique({
    where: { id },
    include: { _count: { select: { devotions: true } } },
  });
  return row ? toPartRecord(row) : null;
}

export async function getPartBySlug(slug: string): Promise<OneStoryPartRecord | null> {
  noStore();
  requireDatabaseUrl();
  const row = await prisma.oneStoryPart.findUnique({
    where: { slug },
    include: { _count: { select: { devotions: true } } },
  });
  return row ? toPartRecord(row) : null;
}

export async function createPart(
  input: OneStoryPartInput,
  intent: "draft" | "publish" = "draft",
): Promise<OneStoryPartRecord> {
  requireDatabaseUrl();
  const issues = validatePartInput(input, intent);
  if (issues.length) throw new Error(issues.map((i) => i.message).join(" "));

  const status: OneStoryPublicationStatus = intent === "publish" ? "PUBLISHED" : input.status ?? "DRAFT";
  const slugBase = (input.slug?.trim() || defaultPartSlug(input.partNumber, input.title)).toLowerCase();
  const slug = await ensureUniquePartSlug(slugBase);

  const row = await prisma.oneStoryPart.create({
    data: {
      partNumber: input.partNumber,
      title: input.title.trim(),
      slug,
      description: sanitizeOneStoryPlainField(input.description ?? "", 20_000),
      introduction: sanitizeOneStoryPlainField(input.introduction ?? "", 50_000),
      coverImageUrl: input.coverImageUrl?.trim() || null,
      coverImagePath: input.coverImagePath?.trim() || null,
      songTitle: input.songTitle?.trim() || null,
      audioUrl: input.audioUrl?.trim() || null,
      musicVideoUrl: input.musicVideoUrl?.trim() || null,
      sortOrder: input.sortOrder ?? input.partNumber,
      status,
      publishedAt: resolvePublishedAt(status, input.publishedAt, null),
    },
    include: { _count: { select: { devotions: true } } },
  });
  return toPartRecord(row);
}

export async function updatePart(
  id: string,
  input: OneStoryPartInput,
  intent: "draft" | "publish" | "unpublish" = "draft",
): Promise<OneStoryPartRecord> {
  requireDatabaseUrl();
  const existing = await prisma.oneStoryPart.findUnique({ where: { id } });
  if (!existing) throw new Error("Part not found.");

  const status: OneStoryPublicationStatus =
    intent === "publish"
      ? "PUBLISHED"
      : intent === "unpublish"
        ? "DRAFT"
        : input.status ?? existing.status;

  const issues = validatePartInput({ ...input, status }, intent === "publish" ? "publish" : "draft");
  if (issues.length) throw new Error(issues.map((i) => i.message).join(" "));

  // Protect part number once published (stable public identity of the part).
  const partNumber =
    existing.status === "PUBLISHED" ? existing.partNumber : input.partNumber;

  let slug = existing.slug;
  if (existing.status !== "PUBLISHED" && input.slug?.trim()) {
    slug = await ensureUniquePartSlug(input.slug.trim().toLowerCase(), id);
  } else if (existing.status !== "PUBLISHED" && input.title.trim() !== existing.title) {
    slug = await ensureUniquePartSlug(defaultPartSlug(partNumber, input.title), id);
  }

  const row = await prisma.oneStoryPart.update({
    where: { id },
    data: {
      partNumber,
      title: input.title.trim(),
      slug,
      description: sanitizeOneStoryPlainField(input.description ?? "", 20_000),
      introduction: sanitizeOneStoryPlainField(input.introduction ?? "", 50_000),
      coverImageUrl: input.coverImageUrl === undefined ? undefined : input.coverImageUrl?.trim() || null,
      coverImagePath:
        input.coverImagePath === undefined ? undefined : input.coverImagePath?.trim() || null,
      songTitle: input.songTitle === undefined ? undefined : input.songTitle?.trim() || null,
      audioUrl: input.audioUrl === undefined ? undefined : input.audioUrl?.trim() || null,
      musicVideoUrl:
        input.musicVideoUrl === undefined ? undefined : input.musicVideoUrl?.trim() || null,
      sortOrder: input.sortOrder ?? existing.sortOrder,
      status,
      publishedAt: resolvePublishedAt(status, input.publishedAt, existing.publishedAt),
    },
    include: { _count: { select: { devotions: true } } },
  });
  return toPartRecord(row);
}

export async function listDevotionsForAdmin(filters?: {
  partId?: string;
  status?: OneStoryPublicationStatus;
  /** Case-insensitive title match, or exact/padded day number when numeric. */
  q?: string;
}): Promise<OneStoryDevotionRecord[]> {
  noStore();
  requireDatabaseUrl();
  const q = filters?.q?.trim() ?? "";
  const dayFromQuery = q ? Number.parseInt(q.replace(/^0+/, "") || q, 10) : NaN;
  const rows = await prisma.oneStoryDevotion.findMany({
    where: {
      ...(filters?.partId ? { partId: filters.partId } : {}),
      ...(filters?.status ? { status: filters.status } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              ...(Number.isFinite(dayFromQuery) && dayFromQuery > 0
                ? [{ dayNumber: dayFromQuery }]
                : []),
            ],
          }
        : {}),
    },
    orderBy: { dayNumber: "asc" },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return rows.map(toDevotionRecord);
}

/** Adjacent admin editors by ascending day number (same part when partId provided). */
export async function getAdjacentAdminDevotionIds(
  devotionId: string,
): Promise<{ prevId: string | null; nextId: string | null }> {
  noStore();
  requireDatabaseUrl();
  const current = await prisma.oneStoryDevotion.findUnique({
    where: { id: devotionId },
    select: { id: true, partId: true, dayNumber: true },
  });
  if (!current) return { prevId: null, nextId: null };

  const [prev, next] = await Promise.all([
    prisma.oneStoryDevotion.findFirst({
      where: {
        partId: current.partId,
        dayNumber: { lt: current.dayNumber },
      },
      orderBy: { dayNumber: "desc" },
      select: { id: true },
    }),
    prisma.oneStoryDevotion.findFirst({
      where: {
        partId: current.partId,
        dayNumber: { gt: current.dayNumber },
      },
      orderBy: { dayNumber: "asc" },
      select: { id: true },
    }),
  ]);

  return { prevId: prev?.id ?? null, nextId: next?.id ?? null };
}

export async function getDevotionById(id: string): Promise<OneStoryDevotionRecord | null> {
  noStore();
  requireDatabaseUrl();
  const row = await prisma.oneStoryDevotion.findUnique({
    where: { id },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return row ? toDevotionRecord(row) : null;
}

export async function getPublishedDevotionByDay(
  dayNumber: number,
): Promise<OneStoryDevotionRecord | null> {
  noStore();
  requireDatabaseUrl();
  const row = await prisma.oneStoryDevotion.findFirst({
    where: { dayNumber, status: "PUBLISHED", part: { status: "PUBLISHED" } },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return row ? toDevotionRecord(row) : null;
}

export async function listPublishedDevotionsForPart(
  partId: string,
): Promise<OneStoryDevotionRecord[]> {
  noStore();
  requireDatabaseUrl();
  const rows = await prisma.oneStoryDevotion.findMany({
    where: { partId, status: "PUBLISHED" },
    orderBy: { dayNumber: "asc" },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return rows.map(toDevotionRecord);
}

export async function getAdjacentPublishedDays(dayNumber: number): Promise<{
  prev: number | null;
  next: number | null;
}> {
  noStore();
  requireDatabaseUrl();
  const [prev, next] = await Promise.all([
    prisma.oneStoryDevotion.findFirst({
      where: { status: "PUBLISHED", dayNumber: { lt: dayNumber }, part: { status: "PUBLISHED" } },
      orderBy: { dayNumber: "desc" },
      select: { dayNumber: true },
    }),
    prisma.oneStoryDevotion.findFirst({
      where: { status: "PUBLISHED", dayNumber: { gt: dayNumber }, part: { status: "PUBLISHED" } },
      orderBy: { dayNumber: "asc" },
      select: { dayNumber: true },
    }),
  ]);
  return { prev: prev?.dayNumber ?? null, next: next?.dayNumber ?? null };
}

/** Admin preview: adjacent days within a part regardless of publication status. */
export async function getAdjacentDaysInPart(
  partId: string,
  dayNumber: number,
): Promise<{ prev: number | null; next: number | null }> {
  noStore();
  requireDatabaseUrl();
  const [prev, next] = await Promise.all([
    prisma.oneStoryDevotion.findFirst({
      where: { partId, dayNumber: { lt: dayNumber } },
      orderBy: { dayNumber: "desc" },
      select: { dayNumber: true },
    }),
    prisma.oneStoryDevotion.findFirst({
      where: { partId, dayNumber: { gt: dayNumber } },
      orderBy: { dayNumber: "asc" },
      select: { dayNumber: true },
    }),
  ]);
  return { prev: prev?.dayNumber ?? null, next: next?.dayNumber ?? null };
}

/** Admin preview: load any devotion by day number (not public). */
export async function getDevotionByDayForAdmin(
  dayNumber: number,
): Promise<OneStoryDevotionRecord | null> {
  noStore();
  requireDatabaseUrl();
  const row = await prisma.oneStoryDevotion.findFirst({
    where: { dayNumber },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return row ? toDevotionRecord(row) : null;
}

export async function getFirstDevotionForAdmin(): Promise<OneStoryDevotionRecord | null> {
  noStore();
  requireDatabaseUrl();
  const row = await prisma.oneStoryDevotion.findFirst({
    orderBy: { dayNumber: "asc" },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return row ? toDevotionRecord(row) : null;
}

export async function getNextDayNumber(): Promise<number> {
  requireDatabaseUrl();
  const max = await prisma.oneStoryDevotion.aggregate({ _max: { dayNumber: true } });
  return (max._max.dayNumber ?? 0) + 1;
}

export async function getFirstPublishedDevotion(): Promise<OneStoryDevotionRecord | null> {
  noStore();
  requireDatabaseUrl();
  const row = await prisma.oneStoryDevotion.findFirst({
    where: { status: "PUBLISHED", part: { status: "PUBLISHED" } },
    orderBy: { dayNumber: "asc" },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return row ? toDevotionRecord(row) : null;
}

async function assertPartExists(partId: string): Promise<void> {
  const part = await prisma.oneStoryPart.findUnique({ where: { id: partId }, select: { id: true } });
  if (!part) throw new Error("Selected part does not exist.");
}

async function assertNoDayConflict(dayNumber: number, excludeId?: string): Promise<void> {
  const existing = await prisma.oneStoryDevotion.findUnique({
    where: { dayNumber },
    select: { id: true },
  });
  if (existing && existing.id !== excludeId) {
    throw new Error(`Day ${dayNumber} already exists.`);
  }
}

/** Ensure publishing day N does not leave a gap vs already-published days (contiguous from 1). */
export async function assertPublishSequenceAllowed(dayNumber: number): Promise<void> {
  if (dayNumber === 1) return;
  const prior = await prisma.oneStoryDevotion.findFirst({
    where: { dayNumber: dayNumber - 1, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!prior) {
    throw new Error(
      `Cannot publish Day ${dayNumber} until Day ${dayNumber - 1} is published (no sequence gaps).`,
    );
  }
}

export async function createDevotion(
  input: OneStoryDevotionInput,
  intent: "draft" | "publish" = "draft",
): Promise<OneStoryDevotionRecord> {
  requireDatabaseUrl();
  const issues = validateDevotionInput(input, intent);
  if (issues.length) throw new Error(issues.map((i) => i.message).join(" "));
  await assertPartExists(input.partId);
  await assertNoDayConflict(input.dayNumber);

  const fields = normalizeDevotionFields(input);
  const status: OneStoryPublicationStatus = intent === "publish" ? "PUBLISHED" : "DRAFT";
  if (status === "PUBLISHED") await assertPublishSequenceAllowed(input.dayNumber);

  const slugBase = (
    input.slug?.trim() || defaultDevotionSlug(input.dayNumber, fields.title)
  ).toLowerCase();
  const slug = await ensureUniqueDevotionSlug(slugBase);

  const row = await prisma.oneStoryDevotion.create({
    data: {
      partId: input.partId,
      dayNumber: input.dayNumber,
      slug,
      title: fields.title,
      lyrics: fields.lyrics,
      thought: fields.thought,
      scripture: fields.scripture as unknown as Prisma.InputJsonValue,
      reflection: fields.reflection,
      response: fields.response,
      prayer: fields.prayer,
      status,
      publishedAt: resolvePublishedAt(status, input.publishedAt, null),
      pdfUrl: input.pdfUrl?.trim() || null,
      pdfPath: input.pdfPath?.trim() || null,
      contentVersion: 1,
    },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return toDevotionRecord(row);
}

export async function updateDevotion(
  id: string,
  input: OneStoryDevotionInput,
  intent: "draft" | "publish" | "unpublish" = "draft",
): Promise<OneStoryDevotionRecord> {
  requireDatabaseUrl();
  const existing = await prisma.oneStoryDevotion.findUnique({ where: { id } });
  if (!existing) throw new Error("Devotion not found.");

  // Disabled locked controls omit partId from FormData — restore before validation.
  const resolved = resolveDevotionUpdateInput(
    {
      partId: existing.partId,
      dayNumber: existing.dayNumber,
      slug: existing.slug,
      status: existing.status,
      publishedAt: existing.publishedAt,
    },
    input,
  );

  const status: OneStoryPublicationStatus =
    intent === "publish"
      ? "PUBLISHED"
      : intent === "unpublish"
        ? "DRAFT"
        : resolved.status ?? existing.status;

  // Saving content on an already-published day must keep publish-quality validation
  // without forcing unpublish. Intent "draft" on a published row updates content only.
  const validateAs =
    intent === "publish" || status === "PUBLISHED" ? "publish" : "draft";
  const issues = validateDevotionInput({ ...resolved, status }, validateAs);
  if (issues.length) throw new Error(issues.map((i) => i.message).join(" "));
  await assertPartExists(resolved.partId);

  // Permanent URL / day stability: lock dayNumber + slug once ever published.
  const wasPublished = existing.status === "PUBLISHED" || existing.publishedAt != null;
  const dayNumber = wasPublished ? existing.dayNumber : resolved.dayNumber;
  if (!wasPublished) await assertNoDayConflict(dayNumber, id);

  if (status === "PUBLISHED" && existing.status !== "PUBLISHED") {
    await assertPublishSequenceAllowed(dayNumber);
  }

  if (intent === "unpublish") {
    const later = await prisma.oneStoryDevotion.findFirst({
      where: { status: "PUBLISHED", dayNumber: { gt: existing.dayNumber } },
      select: { dayNumber: true },
    });
    if (later) {
      throw new Error(
        `Cannot unpublish Day ${existing.dayNumber} while Day ${later.dayNumber} remains published (would create a gap). Unpublish later days first.`,
      );
    }
  }

  const fields = normalizeDevotionFields(resolved);
  let slug = existing.slug;
  if (!wasPublished) {
    const slugBase = (
      resolved.slug?.trim() || defaultDevotionSlug(dayNumber, fields.title)
    ).toLowerCase();
    slug = await ensureUniqueDevotionSlug(slugBase, id);
  }

  const row = await prisma.oneStoryDevotion.update({
    where: { id },
    data: {
      partId: wasPublished ? existing.partId : resolved.partId,
      dayNumber,
      slug,
      title: fields.title,
      lyrics: fields.lyrics,
      thought: fields.thought,
      scripture: fields.scripture as unknown as Prisma.InputJsonValue,
      reflection: fields.reflection,
      response: fields.response,
      prayer: fields.prayer,
      status,
      publishedAt: resolvePublishedAt(status, resolved.publishedAt, existing.publishedAt),
      pdfUrl: resolved.pdfUrl === undefined ? undefined : resolved.pdfUrl?.trim() || null,
      pdfPath: resolved.pdfPath === undefined ? undefined : resolved.pdfPath?.trim() || null,
      contentVersion: { increment: 1 },
    },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return toDevotionRecord(row);
}

export async function setDevotionPdf(
  id: string,
  pdf: { url: string | null; path: string | null },
): Promise<OneStoryDevotionRecord> {
  requireDatabaseUrl();
  const row = await prisma.oneStoryDevotion.update({
    where: { id },
    data: { pdfUrl: pdf.url, pdfPath: pdf.path, contentVersion: { increment: 1 } },
    include: {
      part: { select: { id: true, partNumber: true, title: true, slug: true, status: true } },
    },
  });
  return toDevotionRecord(row);
}

/** Bulk-publish consecutive draft days starting from the first valid draft in sequence. */
export async function bulkPublishConsecutiveDevotions(
  ids: string[],
): Promise<{ published: string[]; skipped: { id: string; reason: string }[] }> {
  requireDatabaseUrl();
  const published: string[] = [];
  const skipped: { id: string; reason: string }[] = [];

  const rows = await prisma.oneStoryDevotion.findMany({
    where: { id: { in: ids } },
    orderBy: { dayNumber: "asc" },
  });

  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      if (row.status === "PUBLISHED") {
        skipped.push({ id: row.id, reason: "Already published." });
        continue;
      }
      const input: OneStoryDevotionInput = {
        partId: row.partId,
        dayNumber: row.dayNumber,
        title: row.title,
        lyrics: row.lyrics,
        thought: row.thought,
        scripture: normalizeScripturePassages(row.scripture),
        reflection: row.reflection,
        response: row.response,
        prayer: row.prayer,
      };
      const issues = validateDevotionInput(input, "publish");
      if (issues.length) {
        skipped.push({ id: row.id, reason: issues.map((i) => i.message).join(" ") });
        continue;
      }
      if (row.dayNumber > 1) {
        const prior = await tx.oneStoryDevotion.findFirst({
          where: { dayNumber: row.dayNumber - 1, status: "PUBLISHED" },
          select: { id: true },
        });
        if (!prior) {
          skipped.push({
            id: row.id,
            reason: `Day ${row.dayNumber - 1} is not published.`,
          });
          continue;
        }
      }
      await tx.oneStoryDevotion.update({
        where: { id: row.id },
        data: {
          status: "PUBLISHED",
          publishedAt: row.publishedAt ?? new Date(),
          contentVersion: { increment: 1 },
        },
      });
      published.push(row.id);
    }
  });

  return { published, skipped };
}

export async function listAllPublishedDayNumbers(): Promise<number[]> {
  noStore();
  requireDatabaseUrl();
  const rows = await prisma.oneStoryDevotion.findMany({
    where: { status: "PUBLISHED", part: { status: "PUBLISHED" } },
    select: { dayNumber: true },
    orderBy: { dayNumber: "asc" },
  });
  return rows.map((r) => r.dayNumber);
}
