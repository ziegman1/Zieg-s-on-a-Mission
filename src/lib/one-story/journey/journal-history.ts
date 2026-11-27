import "server-only";

import {
  getDevotionMetaForOwner,
  listPublishedCatalog,
} from "@/lib/one-story/journey/catalog";
import {
  ONE_STORY_JOURNAL_HISTORY_PAGE_SIZE,
  ONE_STORY_JOURNAL_SEARCH_MAX_ENTRIES,
} from "@/lib/one-story/journey/config";
import { listJournalEntriesForReader } from "@/lib/one-story/journal/service";
import type { JournalEntryView } from "@/lib/one-story/journal/types";

export type JournalHistoryItem = {
  id: string;
  devotionId: string;
  plaintext: string;
  revision: number;
  updatedAt: string;
  dayNumber: number | null;
  title: string | null;
  partId: string | null;
  partNumber: number | null;
  partTitle: string | null;
  devotionAvailable: boolean;
};

export type JournalHistoryResult = {
  items: JournalHistoryItem[];
  totalMatched: number;
  page: number;
  pageSize: number;
  /** Decrypt-in-process search scanned at most this many newest entries. */
  searchScopeLimit: number;
  sort: "recent" | "narrative";
};

function excerptMatch(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

/**
 * Bounded journal history for the owning reader.
 * Search decrypts in-process for this reader only — no plaintext DB indexes.
 * Scope limited to the newest ONE_STORY_JOURNAL_SEARCH_MAX_ENTRIES entries.
 */
export async function getJournalHistoryForReader(input: {
  readerId: string;
  page?: number;
  pageSize?: number;
  sort?: "recent" | "narrative";
  partId?: string | null;
  query?: string | null;
  forceMock?: boolean;
}): Promise<JournalHistoryResult> {
  const pageSize = Math.min(
    input.pageSize ?? ONE_STORY_JOURNAL_HISTORY_PAGE_SIZE,
    50,
  );
  const page = Math.max(1, input.page ?? 1);
  const sort = input.sort ?? "recent";
  const query = input.query?.trim() || null;

  const entries = await listJournalEntriesForReader({
    readerId: input.readerId,
    forceMock: input.forceMock,
    limit: ONE_STORY_JOURNAL_SEARCH_MAX_ENTRIES,
  });

  const catalog = await listPublishedCatalog().catch(() => []);
  const byId = new Map(catalog.map((c) => [c.id, c]));

  const enriched: JournalHistoryItem[] = [];
  for (const e of entries) {
    if (query && !excerptMatch(e.plaintext, query)) continue;

    const published = byId.get(e.devotionId);
    let meta: Awaited<ReturnType<typeof getDevotionMetaForOwner>> = null;
    if (!published && !input.forceMock) {
      meta = await getDevotionMetaForOwner(e.devotionId);
    }

    const partId = published?.partId ?? null;
    if (input.partId && partId !== input.partId) continue;

    enriched.push({
      id: e.id,
      devotionId: e.devotionId,
      plaintext: e.plaintext,
      revision: e.revision,
      updatedAt: e.updatedAt,
      dayNumber: published?.dayNumber ?? meta?.dayNumber ?? null,
      title: published?.title ?? meta?.title ?? null,
      partId,
      partNumber: published?.partNumber ?? meta?.partNumber ?? null,
      partTitle: published?.partTitle ?? meta?.partTitle ?? null,
      devotionAvailable: published
        ? true
        : Boolean(meta?.available),
    });
  }

  if (sort === "narrative") {
    enriched.sort((a, b) => {
      const da = a.dayNumber ?? Number.MAX_SAFE_INTEGER;
      const db = b.dayNumber ?? Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  } else {
    enriched.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  const totalMatched = enriched.length;
  const start = (page - 1) * pageSize;
  const items = enriched.slice(start, start + pageSize);

  return {
    items,
    totalMatched,
    page,
    pageSize,
    searchScopeLimit: ONE_STORY_JOURNAL_SEARCH_MAX_ENTRIES,
    sort,
  };
}

/** Phase 4E export hook — returns decrypted entries for the owner only. */
export async function listJournalEntriesForExport(
  readerId: string,
  options?: { forceMock?: boolean; limit?: number },
): Promise<JournalEntryView[]> {
  return listJournalEntriesForReader({
    readerId,
    forceMock: options?.forceMock,
    limit: options?.limit ?? 2_000,
    forExport: true,
  });
}
