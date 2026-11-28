import type { OneStoryDevotionInput, OneStoryPublicationStatus } from "@/lib/one-story/types";

export type LockedDevotionIdentity = {
  partId: string;
  dayNumber: number;
  slug: string;
  status: OneStoryPublicationStatus;
  publishedAt: Date | string | null;
};

/**
 * Once a devotion has been published (or retains publishedAt), part / day / slug
 * are immutable. Callers may omit those fields (e.g. disabled form controls);
 * always rehydrate from the existing row before validation.
 */
export function wasDevotionEverPublished(row: LockedDevotionIdentity): boolean {
  return row.status === "PUBLISHED" || row.publishedAt != null;
}

export function resolveDevotionUpdateInput(
  existing: LockedDevotionIdentity,
  input: OneStoryDevotionInput,
): OneStoryDevotionInput {
  if (!wasDevotionEverPublished(existing)) return input;
  return {
    ...input,
    partId: existing.partId,
    dayNumber: existing.dayNumber,
    slug: existing.slug,
  };
}
