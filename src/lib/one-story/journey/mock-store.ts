/**
 * Process-local mock progress + bookmarks for admin preview / tests.
 * Never writes to the shared production database.
 * Stored on globalThis so Next.js HMR does not wipe an in-flight preview session.
 */

export type MockProgressRow = {
  readerId: string;
  devotionId: string;
  firstOpenedAt: Date | null;
  lastOpenedAt: Date | null;
  completedAt: Date | null;
};

export type MockBookmarkRow = {
  readerId: string;
  devotionId: string;
  createdAt: Date;
};

type JourneyMockGlobal = typeof globalThis & {
  __oneStoryJourneyProgressMock?: Map<string, MockProgressRow>;
  __oneStoryJourneyBookmarksMock?: Map<string, MockBookmarkRow>;
};

const g = globalThis as JourneyMockGlobal;
const progress = (g.__oneStoryJourneyProgressMock ??= new Map<string, MockProgressRow>());
const bookmarks = (g.__oneStoryJourneyBookmarksMock ??= new Map<string, MockBookmarkRow>());

function pKey(readerId: string, devotionId: string) {
  return `${readerId}::${devotionId}`;
}

export function resetOneStoryJourneyMockStoreForTests(): void {
  progress.clear();
  bookmarks.clear();
}

/** Remove all mock progress + bookmarks for one simulated reader. */
export function mockClearJourneyReader(readerId: string): void {
  for (const key of [...progress.keys()]) {
    if (key.startsWith(`${readerId}::`)) progress.delete(key);
  }
  for (const key of [...bookmarks.keys()]) {
    if (key.startsWith(`${readerId}::`)) bookmarks.delete(key);
  }
}

export function mockListProgress(readerId: string): MockProgressRow[] {
  return [...progress.values()].filter((r) => r.readerId === readerId);
}

export function mockGetProgress(
  readerId: string,
  devotionId: string,
): MockProgressRow | null {
  return progress.get(pKey(readerId, devotionId)) ?? null;
}

export function mockUpsertOpened(readerId: string, devotionId: string, now = new Date()) {
  const k = pKey(readerId, devotionId);
  const existing = progress.get(k);
  if (!existing) {
    progress.set(k, {
      readerId,
      devotionId,
      firstOpenedAt: now,
      lastOpenedAt: now,
      completedAt: null,
    });
    return;
  }
  progress.set(k, {
    ...existing,
    firstOpenedAt: existing.firstOpenedAt ?? now,
    lastOpenedAt: now,
  });
}

export function mockSetCompleted(
  readerId: string,
  devotionId: string,
  completed: boolean,
  now = new Date(),
): MockProgressRow {
  const k = pKey(readerId, devotionId);
  const existing = progress.get(k);
  const row: MockProgressRow = {
    readerId,
    devotionId,
    firstOpenedAt: existing?.firstOpenedAt ?? now,
    lastOpenedAt: now,
    completedAt: completed ? now : null,
  };
  progress.set(k, row);
  return row;
}

export function mockListBookmarks(readerId: string): MockBookmarkRow[] {
  return [...bookmarks.values()]
    .filter((r) => r.readerId === readerId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function mockHasBookmark(readerId: string, devotionId: string): boolean {
  return bookmarks.has(pKey(readerId, devotionId));
}

export function mockAddBookmark(readerId: string, devotionId: string): MockBookmarkRow {
  const k = pKey(readerId, devotionId);
  const existing = bookmarks.get(k);
  if (existing) return existing;
  const row = { readerId, devotionId, createdAt: new Date() };
  bookmarks.set(k, row);
  return row;
}

export function mockRemoveBookmark(readerId: string, devotionId: string): boolean {
  return bookmarks.delete(pKey(readerId, devotionId));
}

/** Seed fictional scenarios for admin preview. */
export function seedJourneyPreviewScenario(
  readerId: string,
  scenario: string,
  catalogDevotionIds: string[],
): void {
  // Clear this reader's mock rows
  for (const key of [...progress.keys()]) {
    if (key.startsWith(`${readerId}::`)) progress.delete(key);
  }
  for (const key of [...bookmarks.keys()]) {
    if (key.startsWith(`${readerId}::`)) bookmarks.delete(key);
  }

  const ids = catalogDevotionIds;
  if (scenario === "new" || ids.length === 0) return;

  if (scenario === "partial" || scenario === "default") {
    const n = Math.min(3, Math.max(1, ids.length - 1));
    for (let i = 0; i < n; i += 1) {
      mockSetCompleted(readerId, ids[i]!, true);
    }
    if (ids[0]) mockAddBookmark(readerId, ids[0]);
    if (ids[2]) mockAddBookmark(readerId, ids[2]);
    return;
  }

  if (scenario === "complete") {
    for (const id of ids) mockSetCompleted(readerId, id, true);
    if (ids[0]) mockAddBookmark(readerId, ids[0]);
    return;
  }

  if (scenario === "out-of-order") {
    // Complete a later day without earlier ones.
    if (ids.length >= 3) {
      mockSetCompleted(readerId, ids[2]!, true);
      mockAddBookmark(readerId, ids[2]!);
    } else if (ids[0]) {
      mockSetCompleted(readerId, ids[0], true);
    }
  }
}
