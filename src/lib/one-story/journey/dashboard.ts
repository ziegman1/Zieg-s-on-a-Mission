import "server-only";

import { listBookmarksForReader } from "@/lib/one-story/journey/bookmarks";
import {
  getDevotionMetaForOwner,
  listPublishedCatalog,
} from "@/lib/one-story/journey/catalog";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import {
  computePartProgress,
  selectNextIncompleteDevotion,
} from "@/lib/one-story/journey/next-incomplete";
import { listCompletedDevotionIds } from "@/lib/one-story/journey/progress";
import type { JourneyDashboard } from "@/lib/one-story/journey/types";
import { isOneStoryJournalEnabled } from "@/lib/one-story/journal/config";
import { listJournalEntriesForReader } from "@/lib/one-story/journal/service";

function excerpt(text: string, max = 180): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}…`;
}

export async function buildJourneyDashboard(input: {
  readerId: string;
  forceMock?: boolean;
  /** Optional override catalog for admin preview without DB published content. */
  catalogOverride?: Awaited<ReturnType<typeof listPublishedCatalog>>;
}): Promise<JourneyDashboard | null> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) return null;

  const catalog =
    input.catalogOverride ?? (await listPublishedCatalog().catch(() => []));
  const completed = await listCompletedDevotionIds(input.readerId, input.forceMock);
  const continueTarget = selectNextIncompleteDevotion(catalog, completed);
  const partProgress = computePartProgress(catalog, completed);

  const placePart =
    continueTarget != null
      ? partProgress.find((p) => p.partNumber === continueTarget.partNumber) ?? null
      : partProgress[partProgress.length - 1] ?? null;

  let recentJournal: JourneyDashboard["recentJournal"] = [];
  let journalEntryCount = 0;
  if (isOneStoryJournalEnabled() || input.forceMock) {
    const entries = await listJournalEntriesForReader({
      readerId: input.readerId,
      forceMock: input.forceMock,
      limit: 40,
    });
    journalEntryCount = entries.length;
    const recent = entries.slice(0, 5);
    recentJournal = await Promise.all(
      recent.map(async (e) => {
        const meta = input.catalogOverride
          ? (() => {
              const hit = catalog.find((c) => c.id === e.devotionId);
              return hit
                ? {
                    dayNumber: hit.dayNumber,
                    title: hit.title,
                    available: true,
                  }
                : {
                    dayNumber: null as number | null,
                    title: "A devotion from your journey",
                    available: false,
                  };
            })()
          : await getDevotionMetaForOwner(e.devotionId);
        return {
          id: e.id,
          devotionId: e.devotionId,
          dayNumber: meta?.dayNumber ?? null,
          title: meta?.title ?? null,
          excerpt: excerpt(e.plaintext),
          updatedAt: e.updatedAt,
          devotionAvailable: meta?.available ?? false,
        };
      }),
    );
  }

  const bookmarkRows = await listBookmarksForReader({
    readerId: input.readerId,
    forceMock: input.forceMock,
  });
  const bookmarks = await Promise.all(
    bookmarkRows.slice(0, 12).map(async (b) => {
      const meta = input.catalogOverride
        ? (() => {
            const hit = catalog.find((c) => c.id === b.devotionId);
            return hit
              ? {
                  dayNumber: hit.dayNumber,
                  title: hit.title,
                  partTitle: hit.partTitle,
                  available: true,
                }
              : {
                  dayNumber: null as number | null,
                  title: "A saved devotion",
                  partTitle: null as string | null,
                  available: false,
                };
          })()
        : await getDevotionMetaForOwner(b.devotionId);
      return {
        devotionId: b.devotionId,
        dayNumber: meta?.dayNumber ?? null,
        title: meta?.title ?? null,
        partTitle: meta && "partTitle" in meta ? meta.partTitle : null,
        createdAt: b.createdAt.toISOString(),
        devotionAvailable: meta?.available ?? false,
      };
    }),
  );

  return {
    simulated: Boolean(input.forceMock),
    place: {
      partNumber: placePart?.partNumber ?? null,
      partTitle: placePart?.partTitle ?? null,
      partSlug: placePart?.partSlug ?? null,
      completedInPart: placePart?.completedCount ?? 0,
      publishedInPart: placePart?.publishedCount ?? 0,
    },
    continueTarget,
    allPublishedComplete: catalog.length > 0 && continueTarget === null,
    hasStarted: completed.size > 0,
    partProgress,
    recentJournal,
    bookmarks,
    journalEntryCount,
  };
}
