import "server-only";

import {
  getProductionMockPersistenceError,
  resolveOneStoryPersistenceMode,
} from "@/lib/one-story/persistence-guards";

/** Production-safe default: MY JOURNEY stays off until explicitly enabled. */
export function isOneStoryJourneyEnabled(): boolean {
  return process.env.ONE_STORY_JOURNEY_ENABLED?.trim() === "1";
}

/**
 * Persistence for progress/bookmarks:
 * - mock — admin preview / unit tests (never shared DB)
 * - database — Prisma (after migration)
 *
 * Production rejects env-configured mock.
 */
export function getOneStoryJourneyPersistenceMode(): "mock" | "database" {
  return resolveOneStoryPersistenceMode(
    process.env.ONE_STORY_JOURNEY_PERSISTENCE_MODE,
  );
}

export function getOneStoryJourneyPersistenceConfigError(): string | null {
  if (!isOneStoryJourneyEnabled()) return "ONE STORY journey is disabled.";
  return getProductionMockPersistenceError(
    "ONE STORY journey",
    getOneStoryJourneyPersistenceMode(),
  );
}

export const ONE_STORY_JOURNAL_HISTORY_PAGE_SIZE = 20;
export const ONE_STORY_JOURNAL_SEARCH_MAX_ENTRIES = 200;
