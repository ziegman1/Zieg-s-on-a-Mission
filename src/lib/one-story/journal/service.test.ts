import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    oneStoryDevotion: { findFirst: vi.fn() },
    oneStoryReader: { findUnique: vi.fn() },
    oneStoryJournalEntry: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import {
  deleteJournalEntryForReader,
  getJournalEntryForReader,
  listJournalEntriesForReader,
  saveJournalEntryForReader,
} from "./service";
import { resetOneStoryJournalMockStoreForTests } from "./mock-store";

const devotionFind = vi.mocked(prisma.oneStoryDevotion.findFirst);
const readerFind = vi.mocked(prisma.oneStoryReader.findUnique);

describe("ONE STORY journal service (mock persistence)", () => {
  beforeEach(() => {
    resetOneStoryJournalMockStoreForTests();
    process.env.ONE_STORY_JOURNAL_ENABLED = "1";
    process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE = "mock";
  });

  afterEach(() => {
    resetOneStoryJournalMockStoreForTests();
    vi.clearAllMocks();
    delete process.env.ONE_STORY_JOURNAL_ENABLED;
    delete process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE;
  });

  it("saves, loads, and lists for one reader only", async () => {
    const save = await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "First reflection",
      expectedRevision: 0,
      forceMock: true,
    });
    expect(save.ok).toBe(true);
    if (!save.ok) return;

    const loaded = await getJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      forceMock: true,
    });
    expect(loaded?.plaintext).toBe("First reflection");

    const other = await getJournalEntryForReader({
      readerId: "reader_b",
      devotionId: "dev_1",
      forceMock: true,
    });
    expect(other).toBeNull();

    const listed = await listJournalEntriesForReader({
      readerId: "reader_a",
      forceMock: true,
    });
    expect(listed).toHaveLength(1);
  });

  it("rejects stale revisions (concurrent tabs)", async () => {
    await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "v1",
      expectedRevision: 0,
      forceMock: true,
    });
    const again = await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "v2",
      expectedRevision: 1,
      forceMock: true,
    });
    expect(again.ok).toBe(true);

    const stale = await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "stale",
      expectedRevision: 1,
      forceMock: true,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.status).toBe(409);
      expect(stale.code).toBe("conflict");
    }
  });

  it("deletes a response", async () => {
    await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "to delete",
      expectedRevision: 0,
      forceMock: true,
    });
    const del = await deleteJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      forceMock: true,
    });
    expect(del).toEqual({ ok: true });
    expect(
      await getJournalEntryForReader({
        readerId: "reader_a",
        devotionId: "dev_1",
        forceMock: true,
      }),
    ).toBeNull();
  });

  it("fails closed when journaling is disabled", async () => {
    process.env.ONE_STORY_JOURNAL_ENABLED = "0";
    const result = await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "nope",
      expectedRevision: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("disabled");
  });
});

describe("ONE STORY journal database mode guards", () => {
  beforeEach(() => {
    process.env.ONE_STORY_JOURNAL_ENABLED = "1";
    process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE = "database";
    delete process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY;
    delete process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1;
    readerFind.mockResolvedValue({
      journalConsentAt: new Date(),
      journalConsentWithdrawnAt: null,
    } as never);
  });

  afterEach(() => {
    delete process.env.ONE_STORY_JOURNAL_ENABLED;
    delete process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE;
    vi.clearAllMocks();
  });

  it("fails closed without encryption key", async () => {
    const result = await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "secret",
      expectedRevision: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(503);
      expect(result.code).toBe("unavailable");
    }
  });

  it("rejects unpublished / draft devotion journaling", async () => {
    process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1 = randomKeyB64();
    devotionFind.mockResolvedValue(null);
    const result = await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "draft_dev",
      plaintext: "should not save",
      expectedRevision: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
      expect(result.code).toBe("forbidden");
    }
  });

  it("requires journal consent before database writes", async () => {
    readerFind.mockResolvedValue({
      journalConsentAt: null,
      journalConsentWithdrawnAt: null,
    } as never);
    const result = await saveJournalEntryForReader({
      readerId: "reader_a",
      devotionId: "dev_1",
      plaintext: "no consent",
      expectedRevision: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
      expect(result.code).toBe("journal_consent_required");
    }
  });
});

function randomKeyB64(): string {
  const bytes = Buffer.alloc(32, 7);
  return bytes.toString("base64url");
}
