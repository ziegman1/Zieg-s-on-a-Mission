import "server-only";

import { prisma } from "@/lib/db";
import type { PublishedCatalogDevotion } from "@/lib/one-story/journey/types";

/**
 * Published narrative catalog in global day order.
 * Never includes DRAFT / ARCHIVED titles or unpublished parts.
 */
export async function listPublishedCatalog(): Promise<PublishedCatalogDevotion[]> {
  const rows = await prisma.oneStoryDevotion.findMany({
    where: { status: "PUBLISHED", part: { status: "PUBLISHED" } },
    orderBy: { dayNumber: "asc" },
    select: {
      id: true,
      dayNumber: true,
      title: true,
      partId: true,
      part: { select: { id: true, partNumber: true, title: true, slug: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    dayNumber: r.dayNumber,
    title: r.title,
    partId: r.partId,
    partNumber: r.part.partNumber,
    partTitle: r.part.title,
    partSlug: r.part.slug,
  }));
}

/** Map of devotionId → published catalog row (published only). */
export async function getPublishedCatalogMap(): Promise<
  Map<string, PublishedCatalogDevotion>
> {
  const list = await listPublishedCatalog();
  return new Map(list.map((d) => [d.id, d]));
}

/**
 * Lightweight metadata for owner journal/bookmark links when a devotion is no longer public.
 * Returns title/day only when the row still exists — never invents unpublished titles for others.
 * Callers must already own the journal/bookmark row.
 */
export async function getDevotionMetaForOwner(devotionId: string): Promise<{
  dayNumber: number;
  title: string;
  available: boolean;
  partTitle: string | null;
  partSlug: string | null;
  partNumber: number | null;
} | null> {
  const row = await prisma.oneStoryDevotion.findUnique({
    where: { id: devotionId },
    select: {
      dayNumber: true,
      title: true,
      status: true,
      part: { select: { title: true, slug: true, partNumber: true, status: true } },
    },
  });
  if (!row) return null;
  const available = row.status === "PUBLISHED" && row.part.status === "PUBLISHED";
  return {
    dayNumber: row.dayNumber,
    title: available ? row.title : "A devotion from your journey",
    available,
    partTitle: available ? row.part.title : null,
    partSlug: available ? row.part.slug : null,
    partNumber: available ? row.part.partNumber : null,
  };
}
