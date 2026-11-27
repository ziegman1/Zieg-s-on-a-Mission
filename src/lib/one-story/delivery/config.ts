import "server-only";

import {
  getProductionMockPersistenceError,
  resolveOneStoryPersistenceMode,
} from "@/lib/one-story/persistence-guards";
import { isOneStoryDailyDeliveryEnabled } from "@/lib/one-story/subscriptions/config";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";

export function getOneStoryDeliveryPersistenceMode(): "mock" | "database" {
  return resolveOneStoryPersistenceMode(
    process.env.ONE_STORY_DELIVERY_PERSISTENCE_MODE,
  );
}

/** Fail closed unless delivery explicitly enabled and configured. */
export function getOneStoryDeliveryConfigError(): string | null {
  if (!isOneStoryDailyDeliveryEnabled()) {
    return "ONE STORY daily delivery is disabled.";
  }
  if (!getConfiguredOneStoryPublicOrigin()) {
    return "ONE_STORY_PUBLIC_ORIGIN is required for devotion email links.";
  }
  const mockErr = getProductionMockPersistenceError(
    "ONE STORY delivery",
    getOneStoryDeliveryPersistenceMode(),
  );
  if (mockErr) return mockErr;
  return null;
}

export const ONE_STORY_DELIVERY_BATCH_SIZE = 25;
export const ONE_STORY_DELIVERY_LEASE_MS = 1000 * 60 * 3; // 3 minutes
export const ONE_STORY_DELIVERY_MAX_ATTEMPTS = 5;
/** Resend idempotency keys are honored for ~24h — do not blind-retry ACCEPTED/AMBIGUOUS after this. */
export const ONE_STORY_RESEND_IDEMPOTENCY_WINDOW_MS = 1000 * 60 * 60 * 24;
export const ONE_STORY_DELIVERY_UNSUB_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 90; // 90 days in emails

export function shouldMockDevotionEmail(): boolean {
  const mode = (process.env.ONE_STORY_EMAIL_DELIVERY_MODE ?? "").trim().toLowerCase();
  if (mode === "mock" || mode === "test") return true;
  if (process.env.NODE_ENV === "test") return true;
  if (!(process.env.ONE_STORY_RESEND_API_KEY ?? "").trim()) return true;
  // Never send real devotion emails unless delivery is enabled AND mock is off.
  if (!isOneStoryDailyDeliveryEnabled()) return true;
  return false;
}

export function buildDeliveryIdempotencyKey(
  subscriptionId: string,
  dayNumber: number,
): string {
  return `os-devotion:${subscriptionId}:${dayNumber}`;
}
