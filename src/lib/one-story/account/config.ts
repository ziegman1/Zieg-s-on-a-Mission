import "server-only";

import {
  getProductionMockPersistenceError,
  resolveOneStoryPersistenceMode,
} from "@/lib/one-story/persistence-guards";

/** Production-safe default: account management stays off until explicitly enabled. */
export function isOneStoryAccountManagementEnabled(): boolean {
  return process.env.ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED?.trim() === "1";
}

export function getOneStoryAccountPersistenceMode(): "mock" | "database" {
  return resolveOneStoryPersistenceMode(
    process.env.ONE_STORY_ACCOUNT_PERSISTENCE_MODE,
  );
}

export function getOneStoryAccountPersistenceConfigError(): string | null {
  if (!isOneStoryAccountManagementEnabled()) {
    return "ONE STORY account management is disabled.";
  }
  return getProductionMockPersistenceError(
    "ONE STORY account management",
    getOneStoryAccountPersistenceMode(),
  );
}

/** Fresh-auth window for sensitive operations (export all, delete, email change). */
export const ONE_STORY_FRESH_AUTH_WINDOW_MS = 1000 * 60 * 15; // 15 minutes

export const ONE_STORY_EMAIL_CHANGE_TTL_MS = 1000 * 60 * 30; // 30 minutes
export const ONE_STORY_EXPORT_MAX_ENTRIES = 2_000;
export const ONE_STORY_EXPORT_RATE_LIMIT = 5;
export const ONE_STORY_EXPORT_RATE_WINDOW_MS = 1000 * 60 * 15;
export const ONE_STORY_DISPLAY_NAME_MAX = 80;
