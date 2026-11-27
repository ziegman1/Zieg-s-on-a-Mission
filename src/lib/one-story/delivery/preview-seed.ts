import "server-only";

import { resetOneStoryDeliveryMockStoreForTests } from "@/lib/one-story/delivery/mock-store";
import {
  mockUpsertSubscription,
  mockUpdateSubscription,
  resetOneStorySubscriptionMockStoreForTests,
} from "@/lib/one-story/subscriptions/mock-store";
import { initializeDeliveryCursor } from "@/lib/one-story/subscriptions/delivery";
import { nextEasternFiveAm } from "@/lib/one-story/delivery/timezone";

export type DeliveryPreviewScenario =
  | "day001"
  | "multi-position"
  | "morning-run"
  | "duplicate-run"
  | "rate-limit"
  | "temporary-failure"
  | "permanent-bounce"
  | "spam-complaint"
  | "ambiguous"
  | "expired-lease"
  | "paused"
  | "unsub-during"
  | "waiting"
  | "new-content"
  | "missed-run"
  | "dst";

/**
 * Seed fictional subscriptions for delivery preview.
 * Never writes to the shared production database.
 */
export function seedDeliveryPreviewScenario(scenario: DeliveryPreviewScenario): {
  subscriptionIds: string[];
  simulateFailure?: "rate_limited" | "provider_temporary" | "network_timeout" | "invalid_address";
  maxPublishedDay: number;
  note: string;
} {
  resetOneStorySubscriptionMockStoreForTests();
  resetOneStoryDeliveryMockStoreForTests();

  const cursor = initializeDeliveryCursor();
  const base = {
    consentAt: new Date(),
    consentSource: "preview",
    consentVersion: "daily-v1",
    consentWording: "I would like to receive the daily ONE STORY devotional by email.",
  };

  const makeActive = (input: {
    id: string;
    email: string;
    nextDay: number;
    lastDay?: number | null;
    lastAt?: Date | null;
    nextEligible?: Date | null;
    firstName?: string;
  }) => {
    mockUpsertSubscription({
      id: input.id,
      email: input.email,
      emailNormalized: input.email,
      firstName: input.firstName ?? "Jordan",
      status: "ACTIVE",
      ...base,
    });
    mockUpdateSubscription(input.id, {
      confirmedAt: new Date(Date.now() - 86400000),
      nextDayNumber: input.nextDay,
      lastDeliveredDay: input.lastDay ?? null,
      lastDeliveredAt: input.lastAt ?? null,
      nextEligibleAt: input.nextEligible ?? cursor.nextEligibleAt,
    });
  };

  if (scenario === "day001" || scenario === "morning-run" || scenario === "duplicate-run") {
    makeActive({
      id: "preview_del_sub_1",
      email: "day001.preview@example.local",
      nextDay: 1,
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      maxPublishedDay: 3,
      note: "New confirmed subscriber eligible for Day 001.",
    };
  }

  if (scenario === "multi-position") {
    makeActive({
      id: "preview_del_sub_a",
      email: "a.preview@example.local",
      nextDay: 1,
      nextEligible: new Date(Date.now() - 1000),
      firstName: "Ada",
    });
    makeActive({
      id: "preview_del_sub_b",
      email: "b.preview@example.local",
      nextDay: 2,
      lastDay: 1,
      lastAt: new Date(Date.now() - 2 * 86400000),
      nextEligible: new Date(Date.now() - 1000),
      firstName: "Blake",
    });
    makeActive({
      id: "preview_del_sub_c",
      email: "c.preview@example.local",
      nextDay: 3,
      lastDay: 2,
      lastAt: new Date(Date.now() - 2 * 86400000),
      nextEligible: new Date(Date.now() - 1000),
      firstName: "Casey",
    });
    return {
      subscriptionIds: ["preview_del_sub_a", "preview_del_sub_b", "preview_del_sub_c"],
      maxPublishedDay: 3,
      note: "Three subscribers at Days 001, 002, and 003.",
    };
  }

  if (scenario === "rate-limit") {
    makeActive({
      id: "preview_del_sub_1",
      email: "rate.preview@example.local",
      nextDay: 1,
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      simulateFailure: "rate_limited",
      maxPublishedDay: 3,
      note: "Simulated provider rate limit.",
    };
  }

  if (scenario === "temporary-failure") {
    makeActive({
      id: "preview_del_sub_1",
      email: "temp.preview@example.local",
      nextDay: 1,
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      simulateFailure: "provider_temporary",
      maxPublishedDay: 3,
      note: "Simulated temporary provider failure.",
    };
  }

  if (scenario === "permanent-bounce" || scenario === "spam-complaint") {
    makeActive({
      id: "preview_del_sub_1",
      email: "bounce.preview@example.local",
      nextDay: 1,
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      simulateFailure: "invalid_address",
      maxPublishedDay: 3,
      note:
        scenario === "spam-complaint"
          ? "Simulated permanent failure (complaint path uses webhook after accept)."
          : "Simulated permanent invalid address → suppress.",
    };
  }

  if (scenario === "ambiguous") {
    makeActive({
      id: "preview_del_sub_1",
      email: "ambig.preview@example.local",
      nextDay: 1,
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      simulateFailure: "network_timeout",
      maxPublishedDay: 3,
      note: "Simulated ambiguous acceptance (timeout) — no blind retry.",
    };
  }

  if (scenario === "paused") {
    mockUpsertSubscription({
      id: "preview_del_sub_1",
      email: "paused.preview@example.local",
      emailNormalized: "paused.preview@example.local",
      firstName: "Pat",
      status: "PAUSED",
      ...base,
    });
    mockUpdateSubscription("preview_del_sub_1", {
      confirmedAt: new Date(),
      pausedAt: new Date(),
      nextDayNumber: 2,
      lastDeliveredDay: 1,
      lastDeliveredAt: new Date(Date.now() - 86400000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      maxPublishedDay: 3,
      note: "Paused subscription — engine should skip.",
    };
  }

  if (scenario === "unsub-during") {
    makeActive({
      id: "preview_del_sub_1",
      email: "unsub.preview@example.local",
      nextDay: 2,
      lastDay: 1,
      lastAt: new Date(Date.now() - 2 * 86400000),
      nextEligible: new Date(Date.now() - 1000),
    });
    mockUpdateSubscription("preview_del_sub_1", {
      status: "UNSUBSCRIBED",
      unsubscribedAt: new Date(),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      maxPublishedDay: 3,
      note: "Unsubscribed — must not send.",
    };
  }

  if (scenario === "waiting") {
    makeActive({
      id: "preview_del_sub_1",
      email: "wait.preview@example.local",
      nextDay: 99,
      lastDay: 3,
      lastAt: new Date(Date.now() - 86400000),
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      maxPublishedDay: 3,
      note: "Waiting for content past Day 003 — no failed attempts.",
    };
  }

  if (scenario === "new-content") {
    makeActive({
      id: "preview_del_sub_1",
      email: "newcontent.preview@example.local",
      nextDay: 3,
      lastDay: 2,
      lastAt: new Date(Date.now() - 2 * 86400000),
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      maxPublishedDay: 3,
      note: "Day 003 now published — resume one devotion only.",
    };
  }

  if (scenario === "missed-run" || scenario === "dst") {
    makeActive({
      id: "preview_del_sub_1",
      email: "missed.preview@example.local",
      nextDay: 2,
      lastDay: 1,
      lastAt: new Date(Date.now() - 3 * 86400000),
      nextEligible: new Date(Date.now() - 2 * 86400000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      maxPublishedDay: 3,
      note:
        scenario === "dst"
          ? "Missed-run recovery around DST — one devotion, no backlog."
          : "Missed scheduler — recover next eligible only, no backlog.",
    };
  }

  if (scenario === "expired-lease") {
    makeActive({
      id: "preview_del_sub_1",
      email: "lease.preview@example.local",
      nextDay: 1,
      nextEligible: new Date(Date.now() - 1000),
    });
    return {
      subscriptionIds: ["preview_del_sub_1"],
      maxPublishedDay: 3,
      note: "Run twice to observe lease recovery behavior on overlap.",
    };
  }

  makeActive({
    id: "preview_del_sub_1",
    email: "default.preview@example.local",
    nextDay: 1,
    nextEligible: nextEasternFiveAm(new Date(Date.now() - 86400000)),
  });
  return {
    subscriptionIds: ["preview_del_sub_1"],
    maxPublishedDay: 3,
    note: "Default preview seed.",
  };
}
