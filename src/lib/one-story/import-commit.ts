import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createPart, getPartById } from "./db";
import type { ParsedImportDevotion, ParsedImportPartHint } from "./import-parse";
import {
  findDuplicateDayNumbers,
  mapOneStoryImportError,
  planDraftCreates,
} from "./import-commit-plan";
import { formatDayNumber } from "./day-url";
import { normalizeScripturePassages } from "./scripture";

export type ImportCommitOptions = {
  partId: string | null;
  createPartFromHint: boolean;
  /** When true, attempt publish after draft create (still validates sequence). */
  publishAfterImport: boolean;
  /** Explicit allow skip of rows that have unrecognized sections. */
  allowUnrecognized: boolean;
  /** Day numbers to skip (conflicts). */
  skipDayNumbers?: number[];
};

export type ImportCommitResult = {
  createdIds: string[];
  skipped: { dayNumber: number; reason: string }[];
  partId: string;
  partCreated: boolean;
};

export { findDuplicateDayNumbers, mapOneStoryImportError, planDraftCreates } from "./import-commit-plan";

/** Interactive transactions on Supabase pooler need a short query count + longer timeout. */
const IMPORT_TX_OPTIONS = {
  maxWait: 15_000,
  timeout: 60_000,
} as const;

/**
 * Transactional import: either all selected draft creates succeed, or none.
 * Uses one bulk insert inside the transaction (not per-row findUnique/create).
 * Publish-after is best-effort per row after the draft transaction commits.
 */
export async function commitOneStoryImport(
  parsed: {
    partHint: ParsedImportPartHint | null;
    leadingUnrecognized: string[];
    trailingUnrecognized: string[];
    devotions: ParsedImportDevotion[];
  },
  options: ImportCommitOptions,
): Promise<ImportCommitResult> {
  try {
    return await commitOneStoryImportInner(parsed, options);
  } catch (error) {
    throw new Error(mapOneStoryImportError(error));
  }
}

async function commitOneStoryImportInner(
  parsed: {
    partHint: ParsedImportPartHint | null;
    leadingUnrecognized: string[];
    trailingUnrecognized: string[];
    devotions: ParsedImportDevotion[];
  },
  options: ImportCommitOptions,
): Promise<ImportCommitResult> {
  if (parsed.leadingUnrecognized.length && !options.allowUnrecognized) {
    throw new Error(
      `Import has unrecognized leading content (${parsed.leadingUnrecognized.length} line(s)). Resolve or enable allow unrecognized.`,
    );
  }
  if (parsed.trailingUnrecognized.length && !options.allowUnrecognized) {
    throw new Error(
      `Import has unrecognized trailing content (${parsed.trailingUnrecognized.length} line(s)). Resolve or enable allow unrecognized.`,
    );
  }

  const fileDayNumbers = parsed.devotions.map((d) => d.dayNumber);
  const duplicateDays = findDuplicateDayNumbers(fileDayNumbers);
  if (duplicateDays.length > 0) {
    throw new Error(
      `Import file contains duplicate day number(s): ${duplicateDays
        .map((d) => String(d).padStart(3, "0"))
        .join(", ")}. Remove duplicates before importing — nothing was written.`,
    );
  }

  let partId = options.partId;
  let partCreated = false;

  if (!partId) {
    if (options.createPartFromHint && parsed.partHint) {
      const part = await createPart(
        {
          partNumber: parsed.partHint.partNumber,
          title: parsed.partHint.title,
          introduction: parsed.partHint.introduction,
          description: "",
        },
        "draft",
      );
      partId = part.id;
      partCreated = true;
    } else {
      throw new Error("Select a part or allow creating a part from the Markdown hint.");
    }
  } else {
    const existing = await getPartById(partId);
    if (!existing) throw new Error("Selected part was not found.");
  }

  if (parsed.devotions.length === 0) {
    return { createdIds: [], skipped: [], partId, partCreated };
  }

  const dayNumbers = parsed.devotions.map((d) => d.dayNumber);
  // Reserve all existing slugs for these day prefixes so -1/-2 suffixes stay unique.
  const slugPrefixFilters = [
    ...new Set(dayNumbers.map((d) => `day-${formatDayNumber(d)}-`)),
  ].map((prefix) => ({ slug: { startsWith: prefix } }));

  const [existingDaysRows, existingSlugRows] = await Promise.all([
    prisma.oneStoryDevotion.findMany({
      where: { dayNumber: { in: dayNumbers } },
      select: { dayNumber: true },
    }),
    slugPrefixFilters.length
      ? prisma.oneStoryDevotion.findMany({
          where: { OR: slugPrefixFilters },
          select: { slug: true },
        })
      : Promise.resolve([] as { slug: string }[]),
  ]);

  const { toCreate, skipped } = planDraftCreates({
    partId,
    devotions: parsed.devotions,
    existingDayNumbers: new Set(existingDaysRows.map((e) => e.dayNumber)),
    reservedSlugs: new Set(existingSlugRows.map((e) => e.slug)),
    skipDayNumbers: options.skipDayNumbers,
    allowUnrecognized: options.allowUnrecognized,
  });

  if (toCreate.length === 0) {
    return { createdIds: [], skipped, partId, partCreated };
  }

  const createdDayNumbers = toCreate.map((row) => row.dayNumber);

  const createdIds = await prisma.$transaction(async (tx) => {
    // Re-check conflicts inside the transaction to close race windows.
    const raced = await tx.oneStoryDevotion.findMany({
      where: { dayNumber: { in: createdDayNumbers } },
      select: { dayNumber: true },
    });
    if (raced.length > 0) {
      throw new Error(
        `Import stopped: day number(s) ${raced
          .map((r) => String(r.dayNumber).padStart(3, "0"))
          .join(", ")} already exist. Nothing was written.`,
      );
    }

    await tx.oneStoryDevotion.createMany({
      data: toCreate.map((row) => ({
        partId: row.partId,
        dayNumber: row.dayNumber,
        slug: row.slug,
        title: row.title,
        lyrics: row.lyrics,
        thought: row.thought,
        scripture: row.scripture as unknown as Prisma.InputJsonValue,
        reflection: row.reflection,
        response: row.response,
        prayer: row.prayer,
        status: "DRAFT",
      })),
    });

    const rows = await tx.oneStoryDevotion.findMany({
      where: { dayNumber: { in: createdDayNumbers } },
      select: { id: true, dayNumber: true },
      orderBy: { dayNumber: "asc" },
    });

    if (rows.length !== toCreate.length) {
      throw new Error(
        "Import verification failed after bulk insert. The transaction was rolled back; please retry.",
      );
    }

    return rows.map((r) => r.id);
  }, IMPORT_TX_OPTIONS);

  if (options.publishAfterImport && createdIds.length) {
    const { updateDevotion } = await import("./db");
    for (const id of createdIds) {
      const row = await prisma.oneStoryDevotion.findUnique({ where: { id } });
      if (!row) continue;
      try {
        await updateDevotion(
          id,
          {
            partId: row.partId,
            dayNumber: row.dayNumber,
            title: row.title,
            lyrics: row.lyrics,
            thought: row.thought,
            scripture: normalizeScripturePassages(row.scripture),
            reflection: row.reflection,
            response: row.response,
            prayer: row.prayer,
          },
          "publish",
        );
      } catch (e) {
        skipped.push({
          dayNumber: row.dayNumber,
          reason: `Saved as draft; publish failed: ${e instanceof Error ? e.message : String(e)}`,
        });
      }
    }
  }

  return { createdIds, skipped, partId, partCreated };
}
