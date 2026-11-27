/**
 * Process-local mock journal persistence for admin preview / local tests.
 * Never writes to the shared production database.
 * Stored on globalThis so Next.js HMR does not wipe an in-flight preview session.
 */

export type MockJournalRow = {
  id: string;
  readerId: string;
  devotionId: string;
  plaintext: string;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

type JournalMockGlobal = typeof globalThis & {
  __oneStoryJournalMock?: Map<string, MockJournalRow>;
};

const g = globalThis as JournalMockGlobal;
const store = (g.__oneStoryJournalMock ??= new Map<string, MockJournalRow>());

function key(readerId: string, devotionId: string): string {
  return `${readerId}::${devotionId}`;
}

export function resetOneStoryJournalMockStoreForTests(): void {
  store.clear();
}

/** Remove all mock journal rows for one simulated reader. */
export function mockClearJournalReader(readerId: string): void {
  for (const k of [...store.keys()]) {
    if (k.startsWith(`${readerId}::`)) store.delete(k);
  }
}

export function mockJournalGet(
  readerId: string,
  devotionId: string,
): MockJournalRow | null {
  return store.get(key(readerId, devotionId)) ?? null;
}

export function mockJournalUpsert(input: {
  id?: string;
  readerId: string;
  devotionId: string;
  plaintext: string;
  expectedRevision: number | null;
}):
  | { ok: true; row: MockJournalRow }
  | { ok: false; reason: "conflict"; row: MockJournalRow } {
  const k = key(input.readerId, input.devotionId);
  const existing = store.get(k);
  if (!existing) {
    if (input.expectedRevision != null && input.expectedRevision !== 0) {
      return {
        ok: false,
        reason: "conflict",
        row: {
          id: "missing",
          readerId: input.readerId,
          devotionId: input.devotionId,
          plaintext: "",
          revision: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      };
    }
    const now = new Date();
    const row: MockJournalRow = {
      id: input.id ?? `mock_${Math.random().toString(36).slice(2, 12)}`,
      readerId: input.readerId,
      devotionId: input.devotionId,
      plaintext: input.plaintext,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    store.set(k, row);
    return { ok: true, row };
  }
  if (
    input.expectedRevision != null &&
    input.expectedRevision !== existing.revision
  ) {
    return { ok: false, reason: "conflict", row: existing };
  }
  const row: MockJournalRow = {
    ...existing,
    plaintext: input.plaintext,
    revision: existing.revision + 1,
    updatedAt: new Date(),
  };
  store.set(k, row);
  return { ok: true, row };
}

export function mockJournalDelete(readerId: string, devotionId: string): boolean {
  return store.delete(key(readerId, devotionId));
}

export function mockJournalListForReader(readerId: string): MockJournalRow[] {
  return [...store.values()]
    .filter((r) => r.readerId === readerId)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}
