import "server-only";

import { prisma } from "@/lib/db";
import { ONE_STORY_EXPORT_MAX_ENTRIES } from "@/lib/one-story/account/config";
import type {
  ExportJournalEntry,
  JournalExportOrder,
  JournalExportPreview,
  JournalExportScope,
} from "@/lib/one-story/account/export/types";
import { listJournalEntriesForExport } from "@/lib/one-story/journey/journal-history";
import {
  getDevotionMetaForOwner,
  listPublishedCatalog,
} from "@/lib/one-story/journey/catalog";
import { authorizeOwnerTestingFixtureDevotion } from "@/lib/one-story/owner-testing/fixture";
import type { OneStoryReaderSession } from "@/lib/one-story/reader-auth/session";

function parseDay(iso: string): number | null {
  const t = Date.parse(`${iso}T00:00:00.000Z`);
  return Number.isFinite(t) ? t : null;
}

function inDateRange(updatedAt: string, from: string, to: string): boolean {
  const t = Date.parse(updatedAt);
  const fromMs = parseDay(from);
  const toEnd = Date.parse(`${to}T23:59:59.999Z`);
  if (fromMs == null || !Number.isFinite(toEnd) || !Number.isFinite(t)) return false;
  return t >= fromMs && t <= toEnd;
}

async function loadThoughtMap(
  devotionIds: string[],
  forceMock?: boolean,
): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  if (forceMock || devotionIds.length === 0) {
    for (const id of devotionIds) map.set(id, null);
    return map;
  }
  const rows = await prisma.oneStoryDevotion.findMany({
    where: {
      id: { in: devotionIds },
      status: "PUBLISHED",
      part: { status: "PUBLISHED" },
    },
    select: { id: true, thought: true },
  });
  for (const id of devotionIds) map.set(id, null);
  for (const r of rows) {
    const thought = r.thought?.trim() || null;
    map.set(r.id, thought);
  }
  return map;
}

/**
 * Decrypt and enrich journal entries for the authenticated owner only.
 * Never exposes unpublished editorial titles/thoughts.
 */
export async function collectExportEntries(input: {
  readerId: string;
  scope: JournalExportScope;
  order: JournalExportOrder;
  forceMock?: boolean;
  /**
   * When provided during owner-testing, authorized draft fixtures may reveal
   * real titles/thoughts in the owner's own export — not via public APIs.
   */
  readerSession?: Pick<OneStoryReaderSession, "readerId" | "email" | "sessionId" | "exp"> | null;
  /** Fictional catalog for admin preview. */
  previewCatalog?: Array<{
    id: string;
    dayNumber: number;
    title: string;
    partId: string;
    partNumber: number;
    partTitle: string;
    thought?: string | null;
  }>;
}): Promise<{
  entries: ExportJournalEntry[];
  preview: JournalExportPreview;
}> {
  const raw = await listJournalEntriesForExport(input.readerId, {
    forceMock: input.forceMock,
    limit: ONE_STORY_EXPORT_MAX_ENTRIES + 1,
  });

  const exceedsLimit = raw.length > ONE_STORY_EXPORT_MAX_ENTRIES;
  const capped = raw.slice(0, ONE_STORY_EXPORT_MAX_ENTRIES);

  const catalog =
    input.previewCatalog ??
    (input.forceMock ? [] : await listPublishedCatalog().catch(() => []));
  const byId = new Map(catalog.map((c) => [c.id, c]));

  const thoughtMap = input.previewCatalog
    ? new Map(
        input.previewCatalog.map((c) => [c.id, c.thought?.trim() || null] as const),
      )
    : await loadThoughtMap(
        capped.map((e) => e.devotionId),
        input.forceMock,
      );

  const enriched: ExportJournalEntry[] = [];
  for (const e of capped) {
    const published = byId.get(e.devotionId);
    let meta: Awaited<ReturnType<typeof getDevotionMetaForOwner>> = null;
    if (!published && !input.forceMock && !input.previewCatalog) {
      meta = await getDevotionMetaForOwner(e.devotionId);
    }

    let fixtureReveal: {
      dayNumber: number;
      title: string;
      partId: string;
      partNumber: number;
      partTitle: string;
      thought: string | null;
    } | null = null;

    if (
      !published &&
      !input.forceMock &&
      !input.previewCatalog &&
      input.readerSession &&
      (await authorizeOwnerTestingFixtureDevotion(input.readerSession, e.devotionId)).ok
    ) {
      const row = await prisma.oneStoryDevotion.findUnique({
        where: { id: e.devotionId },
        select: {
          dayNumber: true,
          title: true,
          thought: true,
          partId: true,
          part: { select: { partNumber: true, title: true } },
        },
      });
      if (row) {
        fixtureReveal = {
          dayNumber: row.dayNumber,
          title: row.title,
          partId: row.partId,
          partNumber: row.part.partNumber,
          partTitle: row.part.title,
          thought: row.thought?.trim() || null,
        };
      }
    }

    const dayNumber =
      published?.dayNumber ?? fixtureReveal?.dayNumber ?? meta?.dayNumber ?? null;
    const partId = published?.partId ?? fixtureReveal?.partId ?? null;
    const available = published
      ? true
      : Boolean(fixtureReveal) || Boolean(meta?.available && input.previewCatalog == null);

    const title = published
      ? published.title
      : fixtureReveal
        ? fixtureReveal.title
        : meta?.available
          ? meta.title
          : meta
            ? "A devotion from your journey"
            : input.previewCatalog
              ? null
              : "A devotion from your journey";

    const entry: ExportJournalEntry = {
      id: e.id,
      devotionId: e.devotionId,
      plaintext: e.plaintext,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      dayNumber,
      title: available || published ? (published?.title ?? title) : title,
      thought:
        available || published
          ? (fixtureReveal?.thought ?? thoughtMap.get(e.devotionId) ?? null)
          : null,
      partId,
      partNumber:
        published?.partNumber ?? fixtureReveal?.partNumber ?? meta?.partNumber ?? null,
      partTitle:
        published?.partTitle ??
        fixtureReveal?.partTitle ??
        (meta?.available ? meta.partTitle : null) ??
        null,
      devotionAvailable:
        Boolean(published) || Boolean(fixtureReveal) || Boolean(meta?.available),
    };

    // Scope filters
    if (input.scope.kind === "part") {
      if (entry.partId !== input.scope.partId) continue;
    } else if (input.scope.kind === "dayRange") {
      if (entry.dayNumber == null) continue;
      if (
        entry.dayNumber < input.scope.fromDay ||
        entry.dayNumber > input.scope.toDay
      ) {
        continue;
      }
    } else if (input.scope.kind === "dateRange") {
      if (!inDateRange(entry.updatedAt, input.scope.from, input.scope.to)) continue;
    }

    enriched.push(entry);
  }

  if (input.order === "narrative") {
    enriched.sort((a, b) => {
      const da = a.dayNumber ?? Number.MAX_SAFE_INTEGER;
      const db = b.dayNumber ?? Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      return a.updatedAt.localeCompare(b.updatedAt);
    });
  } else {
    enriched.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  }

  const partCounts = new Map<string, number>();
  for (const e of enriched) {
    const label =
      e.partTitle && e.partNumber != null
        ? `Part ${e.partNumber}: ${e.partTitle}`
        : e.partTitle ?? "Other reflections";
    partCounts.set(label, (partCounts.get(label) ?? 0) + 1);
  }

  const preview: JournalExportPreview = {
    entryCount: enriched.length,
    order: input.order,
    scope: input.scope,
    exceedsLimit,
    limit: ONE_STORY_EXPORT_MAX_ENTRIES,
    partSummary: [...partCounts.entries()].map(([partTitle, count]) => ({
      partTitle,
      count,
    })),
  };

  return { entries: enriched, preview };
}
