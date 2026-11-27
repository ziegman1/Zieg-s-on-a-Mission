import "server-only";

import { prisma } from "@/lib/db";
import {
  getOneStoryJourneyPersistenceMode,
  isOneStoryJourneyEnabled,
} from "@/lib/one-story/journey/config";
import {
  mockGetProgress,
  mockListProgress,
  mockSetCompleted,
  mockUpsertOpened,
} from "@/lib/one-story/journey/mock-store";
import type { ProgressState } from "@/lib/one-story/journey/types";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryJourneyPersistenceMode(),
  );
}

function toState(row: {
  devotionId: string;
  completedAt: Date | null;
  firstOpenedAt: Date | null;
  lastOpenedAt: Date | null;
}): ProgressState {
  return {
    devotionId: row.devotionId,
    completed: Boolean(row.completedAt),
    completedAt: row.completedAt?.toISOString() ?? null,
    firstOpenedAt: row.firstOpenedAt?.toISOString() ?? null,
    lastOpenedAt: row.lastOpenedAt?.toISOString() ?? null,
  };
}

export async function listCompletedDevotionIds(
  readerId: string,
  forceMock?: boolean,
): Promise<Set<string>> {
  if (!isOneStoryJourneyEnabled() && !forceMock) return new Set();
  if (useMock(forceMock)) {
    return new Set(
      mockListProgress(readerId)
        .filter((r) => r.completedAt)
        .map((r) => r.devotionId),
    );
  }
  const rows = await prisma.oneStoryReaderProgress.findMany({
    where: { readerId, completedAt: { not: null } },
    select: { devotionId: true },
  });
  return new Set(rows.map((r) => r.devotionId));
}

export async function getProgressForDevotion(input: {
  readerId: string;
  devotionId: string;
  forceMock?: boolean;
}): Promise<ProgressState | null> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) return null;
  if (useMock(input.forceMock)) {
    const row = mockGetProgress(input.readerId, input.devotionId);
    return row ? toState(row) : null;
  }
  const row = await prisma.oneStoryReaderProgress.findUnique({
    where: {
      readerId_devotionId: {
        readerId: input.readerId,
        devotionId: input.devotionId,
      },
    },
  });
  return row ? toState(row) : null;
}

/** Optional open tracking — does NOT mark complete. */
export async function recordDevotionOpened(input: {
  readerId: string;
  devotionId: string;
  forceMock?: boolean;
}): Promise<void> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) return;
  if (useMock(input.forceMock)) {
    mockUpsertOpened(input.readerId, input.devotionId);
    return;
  }
  const now = new Date();
  await prisma.oneStoryReaderProgress.upsert({
    where: {
      readerId_devotionId: {
        readerId: input.readerId,
        devotionId: input.devotionId,
      },
    },
    create: {
      readerId: input.readerId,
      devotionId: input.devotionId,
      firstOpenedAt: now,
      lastOpenedAt: now,
    },
    update: { lastOpenedAt: now },
  });
}

export async function setDevotionCompleted(input: {
  readerId: string;
  devotionId: string;
  completed: boolean;
  forceMock?: boolean;
}): Promise<ProgressState> {
  if (!isOneStoryJourneyEnabled() && !input.forceMock) {
    throw new Error("MY JOURNEY is disabled.");
  }
  if (useMock(input.forceMock)) {
    return toState(mockSetCompleted(input.readerId, input.devotionId, input.completed));
  }
  const now = new Date();
  const row = await prisma.oneStoryReaderProgress.upsert({
    where: {
      readerId_devotionId: {
        readerId: input.readerId,
        devotionId: input.devotionId,
      },
    },
    create: {
      readerId: input.readerId,
      devotionId: input.devotionId,
      firstOpenedAt: now,
      lastOpenedAt: now,
      completedAt: input.completed ? now : null,
    },
    update: {
      lastOpenedAt: now,
      completedAt: input.completed ? now : null,
    },
  });
  return toState(row);
}
