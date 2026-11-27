import "server-only";

import {
  getProductionMockPersistenceError,
  resolveOneStoryPersistenceMode,
} from "@/lib/one-story/persistence-guards";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";

/** Production-safe default: subscription enrollment stays off. */
export function isOneStorySubscriptionsEnabled(): boolean {
  return process.env.ONE_STORY_SUBSCRIPTIONS_ENABLED?.trim() === "1";
}

/**
 * Separate future flag for the automated daily delivery scheduler.
 * Enrollment must never implicitly activate delivery.
 */
export function isOneStoryDailyDeliveryEnabled(): boolean {
  return process.env.ONE_STORY_DAILY_DELIVERY_ENABLED?.trim() === "1";
}

export function getOneStorySubscriptionPersistenceMode(): "mock" | "database" {
  return resolveOneStoryPersistenceMode(
    process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE,
  );
}

export function getOneStorySubscriptionConfigError(): string | null {
  if (!isOneStorySubscriptionsEnabled()) {
    return "ONE STORY subscriptions are disabled.";
  }
  if (!getConfiguredOneStoryPublicOrigin()) {
    return "ONE_STORY_PUBLIC_ORIGIN is required for subscription confirmation links.";
  }
  const mockErr = getProductionMockPersistenceError(
    "ONE STORY subscriptions",
    getOneStorySubscriptionPersistenceMode(),
  );
  if (mockErr) return mockErr;
  return null;
}

export {
  ONE_STORY_CONSENT_VERSION,
  ONE_STORY_CONSENT_WORDING,
} from "@/lib/one-story/subscriptions/consent-copy";

export const ONE_STORY_SUBSCRIPTION_CONFIRM_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
export const ONE_STORY_SUBSCRIPTION_MANAGE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
export const ONE_STORY_SUBSCRIPTION_UNSUB_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export const ONE_STORY_SUB_REQUEST_LIMIT = 3;
export const ONE_STORY_SUB_REQUEST_WINDOW_MS = 1000 * 60 * 60; // 1 hour per email
export const ONE_STORY_SUB_REQUEST_IP_LIMIT = 20;
export const ONE_STORY_SUB_CONFIRM_LIMIT = 10;
export const ONE_STORY_SUB_CONFIRM_WINDOW_MS = 1000 * 60 * 15;

export const ONE_STORY_SUBSCRIPTION_FROM_FALLBACK =
  "ONE STORY <journey@onestoryjourney.com>";

export const ONE_STORY_FIRST_NAME_MAX = 80;

/** Documented independence: account deletion ≠ unsubscribe (and vice versa). */
export const SUBSCRIPTION_ACCOUNT_INDEPENDENCE_NOTE =
  "ONE STORY daily subscriptions and reader accounts are independent. The same email may hold both. Unsubscribing does not delete a reader account. Deleting a reader account does not cancel an independently consented subscription. Future preference UIs may offer both controls side-by-side without merging identities.";
