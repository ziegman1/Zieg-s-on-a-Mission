import "server-only";

import type { DeliveryReadiness, SubscriptionStatus } from "@/lib/one-story/subscriptions/types";

/**
 * Phase 5A delivery-cursor architecture (scheduler not implemented).
 *
 * Rules prepared for future Phase 5B:
 * - Every new confirmed subscriber starts at Day 001.
 * - Day 001 may send promptly after confirm when delivery is enabled + published.
 * - Later days: 5:00 AM America/New_York (DST-aware).
 * - At most one scheduled devotion per Eastern calendar day.
 * - Do not send a second devotion on the same Eastern day as initial Day 001.
 * - Never skip unpublished narrative days; never expose draft/archived content.
 * - Email cursor is independent of reader progress/bookmarks/completion.
 * - Email delivery never marks website progress complete.
 * - At end of published content: retain cursor and wait (WAITING_FOR_CONTENT).
 * - Do not auto-restart at Day 001.
 */

export const INITIAL_DELIVERY_DAY = 1;

export function initializeDeliveryCursor(): {
  nextDayNumber: number;
  lastDeliveredDay: null;
  lastDeliveredAt: null;
  nextEligibleAt: Date;
} {
  return {
    nextDayNumber: INITIAL_DELIVERY_DAY,
    lastDeliveredDay: null,
    lastDeliveredAt: null,
    // Eligible immediately for Day 001 once delivery flag is on (scheduler TBD).
    nextEligibleAt: new Date(),
  };
}

/**
 * Compute delivery readiness without mutating consent status.
 * `maxPublishedDay` is the highest published narrative day number, or 0 if none.
 */
export function computeDeliveryReadiness(input: {
  status: SubscriptionStatus;
  nextDayNumber: number;
  maxPublishedDay: number;
}): DeliveryReadiness {
  if (
    input.status !== "ACTIVE" &&
    input.status !== "PAUSED"
  ) {
    return "not_deliverable";
  }
  if (input.maxPublishedDay < 1) return "waiting_for_content";
  if (input.nextDayNumber > input.maxPublishedDay) return "waiting_for_content";
  return "ready";
}

/**
 * Next 5:00 AM America/New_York after a reference instant.
 * Used by future scheduler; exposed here for tests and docs.
 */
export function nextEasternFiveAm(after: Date = new Date()): Date {
  // Iterate hour-by-hour in a TZ-safe way via Intl parts.
  const tz = "America/New_York";
  let cursor = new Date(after.getTime() + 60_000); // start searching after `after`
  for (let i = 0; i < 48 * 60; i += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      minute: "numeric",
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(cursor);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "-1");
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "-1");
    if (hour === 5 && minute === 0) return new Date(cursor);
    cursor = new Date(cursor.getTime() + 60_000);
  }
  // Fallback: +24h
  return new Date(after.getTime() + 24 * 60 * 60 * 1000);
}

/** Eastern calendar date key YYYY-MM-DD for same-day send guards. */
export function easternCalendarDateKey(when: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(when);
}
