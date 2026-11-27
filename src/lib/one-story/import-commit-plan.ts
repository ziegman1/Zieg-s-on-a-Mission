import type { ParsedImportDevotion } from "./import-parse";
import { defaultDevotionSlug } from "./slug";
import { sanitizeOneStoryPlainField } from "./sanitize";
import { validateDevotionInput } from "./validation";
import type { OneStoryScripturePassage } from "./types";

export type ImportSkip = { dayNumber: number; reason: string };

export type PlannedDraftCreate = {
  partId: string;
  dayNumber: number;
  slug: string;
  title: string;
  lyrics: string;
  thought: string;
  scripture: OneStoryScripturePassage[];
  reflection: string;
  response: string;
  prayer: string;
  status: "DRAFT";
};

/** Day numbers that appear more than once in the import file (sorted unique). */
export function findDuplicateDayNumbers(dayNumbers: number[]): number[] {
  const counts = new Map<number, number>();
  for (const day of dayNumbers) {
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([day]) => day)
    .sort((a, b) => a - b);
}

/**
 * Assign collision-free slugs using an in-memory reserved set (existing DB + batch).
 * No database round-trips.
 */
export function allocateUniqueSlugs(
  items: { dayNumber: number; title: string }[],
  reservedSlugs: Set<string>,
): string[] {
  const used = new Set(reservedSlugs);
  const out: string[] = [];
  for (const item of items) {
    let slug = defaultDevotionSlug(item.dayNumber, item.title);
    let n = 0;
    while (used.has(slug)) {
      n += 1;
      slug = `${defaultDevotionSlug(item.dayNumber, item.title).slice(0, 100)}-${n}`;
    }
    used.add(slug);
    out.push(slug);
  }
  return out;
}

export function planDraftCreates(input: {
  partId: string;
  devotions: ParsedImportDevotion[];
  existingDayNumbers: Set<number>;
  reservedSlugs: Set<string>;
  skipDayNumbers?: number[];
  allowUnrecognized: boolean;
}): { toCreate: PlannedDraftCreate[]; skipped: ImportSkip[] } {
  const skip = new Set(input.skipDayNumbers ?? []);
  const skipped: ImportSkip[] = [];
  const accepted: ParsedImportDevotion[] = [];

  for (const d of input.devotions) {
    if (skip.has(d.dayNumber)) {
      skipped.push({ dayNumber: d.dayNumber, reason: "Skipped by operator." });
      continue;
    }
    if (input.existingDayNumbers.has(d.dayNumber)) {
      skipped.push({
        dayNumber: d.dayNumber,
        reason: "Day number already exists — will not overwrite.",
      });
      continue;
    }
    if (d.unrecognizedSections.length && !input.allowUnrecognized) {
      skipped.push({
        dayNumber: d.dayNumber,
        reason: `Unrecognized sections: ${d.unrecognizedSections.map((u) => u.heading).join(", ")}`,
      });
      continue;
    }
    const issues = validateDevotionInput(
      {
        partId: input.partId,
        dayNumber: d.dayNumber,
        title: d.title,
        lyrics: d.lyrics,
        thought: d.thought,
        scripture: d.scripture,
        reflection: d.reflection,
        response: d.response,
        prayer: d.prayer,
      },
      "draft",
    );
    if (issues.length) {
      skipped.push({ dayNumber: d.dayNumber, reason: issues.map((i) => i.message).join(" ") });
      continue;
    }
    accepted.push(d);
  }

  const slugs = allocateUniqueSlugs(
    accepted.map((d) => ({ dayNumber: d.dayNumber, title: d.title })),
    input.reservedSlugs,
  );

  const toCreate: PlannedDraftCreate[] = accepted.map((d, i) => ({
    partId: input.partId,
    dayNumber: d.dayNumber,
    slug: slugs[i]!,
    title: d.title.trim(),
    lyrics: sanitizeOneStoryPlainField(d.lyrics),
    thought: sanitizeOneStoryPlainField(d.thought),
    scripture: d.scripture,
    reflection: sanitizeOneStoryPlainField(d.reflection),
    response: sanitizeOneStoryPlainField(d.response),
    prayer: sanitizeOneStoryPlainField(d.prayer),
    status: "DRAFT" as const,
  }));

  return { toCreate, skipped };
}

/** Map Prisma / infrastructure failures to admin-safe copy (no raw engine dumps). */
export function mapOneStoryImportError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (
    lower.includes("transaction not found") ||
    lower.includes("transaction api error") ||
    lower.includes("transaction already closed") ||
    lower.includes("unable to start a transaction") ||
    (lower.includes("transaction") && lower.includes("timeout"))
  ) {
    return (
      "The import could not be completed because the database transaction timed out. " +
      "No devotion drafts were saved. Please try again — larger imports are now handled in a single bulk write."
    );
  }

  if (lower.includes("unique constraint") || lower.includes("unique_violation")) {
    if (lower.includes("day_number") || lower.includes("daynumber")) {
      return (
        "Import stopped: one or more day numbers already exist. " +
        "Existing days are never overwritten. Remove or skip those days and retry."
      );
    }
    if (lower.includes("slug")) {
      return (
        "Import stopped due to a slug conflict. " +
        "No drafts from this attempt were saved. Adjust titles or retry."
      );
    }
    return "Import stopped due to a duplicate record conflict. No drafts from this attempt were saved.";
  }

  if (lower.includes("invalid `prisma") || lower.includes("prisma client")) {
    return (
      "The import failed due to a database error. " +
      "No devotion drafts were saved from this attempt. Please try again."
    );
  }

  // Prefer short, already user-facing messages from our own throws.
  if (message.length <= 280 && !lower.includes("invocation")) {
    return message;
  }

  return "The import failed unexpectedly. No devotion drafts were saved from this attempt. Please try again.";
}
