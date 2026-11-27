import "server-only";

import { listDevotionsForAdmin, listPartsForAdmin } from "@/lib/one-story/db";
import type { PublishedCatalogDevotion } from "@/lib/one-story/journey/types";

/**
 * Admin-only narrative catalog including DRAFT devotionals for interactive preview.
 * Public surfaces must continue to use listPublishedCatalog().
 */
export async function listAdminPreviewCatalog(): Promise<PublishedCatalogDevotion[]> {
  const [parts, days] = await Promise.all([
    listPartsForAdmin(),
    listDevotionsForAdmin(),
  ]);
  const partById = new Map(parts.map((p) => [p.id, p]));
  return days
    .slice()
    .sort((a, b) => a.dayNumber - b.dayNumber)
    .map((d) => {
      const part = partById.get(d.partId);
      return {
        id: d.id,
        dayNumber: d.dayNumber,
        title: d.title,
        partId: d.partId,
        partNumber: part?.partNumber ?? 0,
        partTitle: part?.title ?? "ONE STORY",
        partSlug: part?.slug ?? "part",
      };
    });
}
