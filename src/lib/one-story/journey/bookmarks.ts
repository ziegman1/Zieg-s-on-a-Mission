import "server-only";

import { prisma } from "@/lib/db";
import {
  getOneStoryJourneyPersistenceMode,
  isOneStoryJourneyEnabled,
} from "@/lib/one-story/journey/config";
import {
  mockAddBookmark,
  mockHasBookmark,
  mockListBookmarks,
  mockRemoveBookmark,
} from "@/lib/one-story/journey/mock-store";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryJourneyPersistenceMode(),
  );
}

export async function isDevotionBookmarked(input: {
  readerId: string;
  devotionId: string;
  forceMock?: boolean;
}): Promise<boolean> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) return false;
  if (useMock(input.forceMock)) {
    return mockHasBookmark(input.readerId, input.devotionId);
  }
  const row = await prisma.oneStoryReaderBookmark.findUnique({
    where: {
      readerId_devotionId: {
        readerId: input.readerId,
        devotionId: input.devotionId,
      },
    },
    select: { id: true },
  });
  return Boolean(row);
}

export async function listBookmarksForReader(input: {
  readerId: string;
  forceMock?: boolean;
}): Promise<Array<{ devotionId: string; createdAt: Date }>> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) return [];
  if (useMock(input.forceMock)) {
    return mockListBookmarks(input.readerId).map((b) => ({
      devotionId: b.devotionId,
      createdAt: b.createdAt,
    }));
  }
  const rows = await prisma.oneStoryReaderBookmark.findMany({
    where: { readerId: input.readerId },
    orderBy: { createdAt: "desc" },
    select: { devotionId: true, createdAt: true },
  });
  return rows;
}

export async function addBookmark(input: {
  readerId: string;
  devotionId: string;
  forceMock?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) {
    return { ok: false, error: "MY JOURNEY is not available.", status: 503 };
  }
  if (useMock(input.forceMock)) {
    mockAddBookmark(input.readerId, input.devotionId);
    return { ok: true };
  }
  try {
    await prisma.oneStoryReaderBookmark.upsert({
      where: {
        readerId_devotionId: {
          readerId: input.readerId,
          devotionId: input.devotionId,
        },
      },
      create: { readerId: input.readerId, devotionId: input.devotionId },
      update: {},
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to save bookmark.", status: 503 };
  }
}

export async function removeBookmark(input: {
  readerId: string;
  devotionId: string;
  forceMock?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) {
    return { ok: false, error: "MY JOURNEY is not available.", status: 503 };
  }
  if (useMock(input.forceMock)) {
    mockRemoveBookmark(input.readerId, input.devotionId);
    return { ok: true };
  }
  await prisma.oneStoryReaderBookmark.deleteMany({
    where: { readerId: input.readerId, devotionId: input.devotionId },
  });
  return { ok: true };
}
