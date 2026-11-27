import type {
  ContinueTarget,
  PublishedCatalogDevotion,
} from "@/lib/one-story/journey/types";

/**
 * Continue My Journey: earliest incomplete published devotion in global narrative order.
 * Independent of email delivery, journal presence, and open/scroll events.
 */
export function selectNextIncompleteDevotion(
  catalog: PublishedCatalogDevotion[],
  completedDevotionIds: Set<string>,
): ContinueTarget {
  for (const d of catalog) {
    if (!completedDevotionIds.has(d.id)) {
      return {
        devotionId: d.id,
        dayNumber: d.dayNumber,
        title: d.title,
        partNumber: d.partNumber,
        partTitle: d.partTitle,
        partSlug: d.partSlug,
      };
    }
  }
  return null;
}

export function computePartProgress(
  catalog: PublishedCatalogDevotion[],
  completedDevotionIds: Set<string>,
) {
  const byPart = new Map<
    string,
    {
      partId: string;
      partNumber: number;
      partTitle: string;
      partSlug: string;
      publishedCount: number;
      completedCount: number;
    }
  >();

  for (const d of catalog) {
    const existing = byPart.get(d.partId);
    if (!existing) {
      byPart.set(d.partId, {
        partId: d.partId,
        partNumber: d.partNumber,
        partTitle: d.partTitle,
        partSlug: d.partSlug,
        publishedCount: 1,
        completedCount: completedDevotionIds.has(d.id) ? 1 : 0,
      });
    } else {
      existing.publishedCount += 1;
      if (completedDevotionIds.has(d.id)) existing.completedCount += 1;
    }
  }

  return [...byPart.values()].sort((a, b) => a.partNumber - b.partNumber);
}
