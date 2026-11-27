/**
 * Post-confirmation orchestration:
 * 1. Welcome email (never advances devotion cursor)
 * 2. Immediate Day 001 devotion when delivery enabled + Day 001 published
 *
 * Soft-fails welcome/Day 001 errors so confirmation itself remains successful.
 * Real sending stays mock/blocked until flags and credentials are authorized.
 */

import "server-only";

import { prisma } from "@/lib/db";
import { runOneStoryDeliveryBatch } from "@/lib/one-story/delivery/engine";
import { deliverOneStoryWelcomeEmail } from "@/lib/one-story/delivery/welcome";
import {
  generateReaderAuthToken,
  hashReaderAuthToken,
} from "@/lib/one-story/reader-auth/tokens";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  getOneStorySubscriptionPersistenceMode,
  isOneStoryDailyDeliveryEnabled,
  ONE_STORY_SUBSCRIPTION_MANAGE_TTL_MS,
  ONE_STORY_SUBSCRIPTION_UNSUB_TTL_MS,
} from "@/lib/one-story/subscriptions/config";
import { computeDeliveryReadiness } from "@/lib/one-story/subscriptions/delivery";
import {
  mockGetSubscription,
  mockStoreManageToken,
} from "@/lib/one-story/subscriptions/mock-store";
import type { SubscriptionStatus } from "@/lib/one-story/subscriptions/types";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";

export type PostConfirmSideEffects = {
  welcome: { ok: boolean; skipped?: boolean; reason?: string; mocked?: boolean };
  dayOne: {
    attempted: boolean;
    accepted?: number;
    skipped?: boolean;
    reason?: string;
  };
};

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStorySubscriptionPersistenceMode(),
  );
}

async function issueManageUrl(
  subscriptionId: string,
  purpose: "MANAGE" | "UNSUBSCRIBE",
  forceMock?: boolean,
): Promise<string> {
  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  const rawToken = generateReaderAuthToken();
  const tokenHash = hashReaderAuthToken(rawToken);
  const ttl =
    purpose === "UNSUBSCRIBE"
      ? ONE_STORY_SUBSCRIPTION_UNSUB_TTL_MS
      : ONE_STORY_SUBSCRIPTION_MANAGE_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);

  if (useMock(forceMock)) {
    mockStoreManageToken(tokenHash, {
      subscriptionId,
      purpose,
      expiresAt,
    });
  } else {
    await prisma.oneStorySubscriptionManageToken.create({
      data: { subscriptionId, purpose, tokenHash, expiresAt },
    });
  }

  const path = purpose === "UNSUBSCRIBE" ? "/unsubscribe" : "/subscribe/manage";
  return `${origin}${path}?token=${encodeURIComponent(rawToken)}`;
}

async function snapshotCursor(input: {
  subscriptionId: string;
  forceMock?: boolean;
}): Promise<{
  nextDayNumber: number;
  lastDeliveredDay: number | null;
  deliveryReadiness: ReturnType<typeof computeDeliveryReadiness>;
} | null> {
  if (useMock(input.forceMock)) {
    const row = mockGetSubscription(input.subscriptionId);
    if (!row) return null;
    const maxDay = Number(process.env.ONE_STORY_PREVIEW_MAX_PUBLISHED_DAY ?? "3");
    return {
      nextDayNumber: row.nextDayNumber,
      lastDeliveredDay: row.lastDeliveredDay,
      deliveryReadiness: computeDeliveryReadiness({
        status: row.status,
        nextDayNumber: row.nextDayNumber,
        maxPublishedDay: Number.isFinite(maxDay) ? maxDay : 3,
      }),
    };
  }
  const row = await prisma.oneStorySubscription.findUnique({
    where: { id: input.subscriptionId },
  });
  if (!row) return null;
  let maxPublishedDay = 0;
  try {
    const pub = await prisma.oneStoryDevotion.findFirst({
      where: { status: "PUBLISHED", part: { status: "PUBLISHED" } },
      orderBy: { dayNumber: "desc" },
      select: { dayNumber: true },
    });
    maxPublishedDay = pub?.dayNumber ?? 0;
  } catch {
    maxPublishedDay = 0;
  }
  return {
    nextDayNumber: row.nextDayNumber,
    lastDeliveredDay: row.lastDeliveredDay,
    deliveryReadiness: computeDeliveryReadiness({
      status: row.status as SubscriptionStatus,
      nextDayNumber: row.nextDayNumber,
      maxPublishedDay,
    }),
  };
}

/**
 * Run after subscription reaches ACTIVE with Day 001 cursor initialized.
 */
export async function runPostConfirmSideEffects(input: {
  subscriptionId: string;
  forceMock?: boolean;
}): Promise<PostConfirmSideEffects> {
  const identity = useMock(input.forceMock)
    ? mockGetSubscription(input.subscriptionId)
    : await prisma.oneStorySubscription.findUnique({
        where: { id: input.subscriptionId },
        select: { email: true, firstName: true },
      });

  const manageUrl = await issueManageUrl(
    input.subscriptionId,
    "MANAGE",
    input.forceMock,
  );
  const unsubscribeUrl = await issueManageUrl(
    input.subscriptionId,
    "UNSUBSCRIBE",
    input.forceMock,
  );

  let welcome: PostConfirmSideEffects["welcome"] = {
    ok: false,
    reason: "identity_missing",
  };
  if (identity) {
    try {
      welcome = await deliverOneStoryWelcomeEmail({
        subscriptionId: input.subscriptionId,
        email: identity.email,
        firstName: identity.firstName,
        manageUrl,
        unsubscribeUrl,
        forceMock: input.forceMock,
      });
    } catch {
      welcome = { ok: false, reason: "welcome_exception", skipped: true };
    }
  }

  const before = await snapshotCursor(input);
  // Day 001 immediate send only when daily delivery is enabled — never because
  // subscription persistence is mocked for tests/previews.
  const deliveryEnabled = isOneStoryDailyDeliveryEnabled();
  const dayOne: PostConfirmSideEffects["dayOne"] = {
    attempted: false,
    skipped: true,
    reason: "not_attempted",
  };

  if (!deliveryEnabled) {
    dayOne.reason = "delivery_disabled";
  } else if (!before || before.nextDayNumber !== 1) {
    dayOne.reason = "cursor_not_day_one";
  } else if (before.deliveryReadiness === "waiting_for_content") {
    dayOne.reason = "waiting_for_content";
  } else {
    try {
      const result = await runOneStoryDeliveryBatch({
        forceMock: input.forceMock,
        onlySubscriptionIds: [input.subscriptionId],
        batchSize: 1,
      });
      dayOne.attempted = true;
      dayOne.accepted = result.accepted;
      dayOne.skipped = result.accepted === 0;
      dayOne.reason = result.errorSummary ?? undefined;
    } catch {
      dayOne.attempted = true;
      dayOne.reason = "day_one_exception";
    }
  }

  if (!dayOne.accepted) {
    const after = await snapshotCursor(input);
    if (
      before &&
      after &&
      (after.nextDayNumber !== before.nextDayNumber ||
        after.lastDeliveredDay !== before.lastDeliveredDay)
    ) {
      console.error(
        "[one-story-post-confirm] unexpected cursor mutation after welcome-only path",
      );
    }
  }

  return { welcome, dayOne };
}
