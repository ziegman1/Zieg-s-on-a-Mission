import "server-only";

import { prisma } from "@/lib/db";
import {
  buildDeliveryIdempotencyKey,
  getOneStoryDeliveryConfigError,
  getOneStoryDeliveryPersistenceMode,
  ONE_STORY_DELIVERY_BATCH_SIZE,
  ONE_STORY_DELIVERY_LEASE_MS,
  ONE_STORY_DELIVERY_MAX_ATTEMPTS,
  ONE_STORY_DELIVERY_UNSUB_TOKEN_TTL_MS,
} from "@/lib/one-story/delivery/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  mockAddSchedulerRun,
  mockGetByIdempotency,
  mockGetBySubDay,
  mockListDeliveries,
  mockUpdateDelivery,
  mockUpsertDelivery,
} from "@/lib/one-story/delivery/mock-store";
import {
  getConfiguredMailingAddress,
} from "@/lib/one-story/delivery/renderer";
import { sendOneStoryDevotionEmail } from "@/lib/one-story/delivery/send-email";
import {
  easternCalendarDateKey,
  isEligibleBySchedule,
  nextEasternFiveAm,
} from "@/lib/one-story/delivery/timezone";
import type { SchedulerRunResult } from "@/lib/one-story/delivery/types";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { resolveDevotionEmailMultimedia } from "@/lib/one-story/email/multimedia-links";
import { normalizeScripturePassages } from "@/lib/one-story/scripture";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";
import { isOneStoryDailyDeliveryEnabled } from "@/lib/one-story/subscriptions/config";
import {
  mockGetSubscription,
  mockListSubscriptions,
  mockStoreManageToken,
  mockUpdateSubscription,
} from "@/lib/one-story/subscriptions/mock-store";
import { generateReaderAuthToken, hashReaderAuthToken } from "@/lib/one-story/reader-auth/tokens";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryDeliveryPersistenceMode(),
  );
}

function backoffMs(attempt: number): number {
  const base = Math.min(60 * 60 * 1000, 1000 * 30 * 2 ** Math.max(0, attempt - 1));
  const jitter = Math.floor(Math.random() * 5000);
  return base + jitter;
}

type PublishedDevotion = {
  id: string;
  dayNumber: number;
  title: string;
  lyrics: string;
  thought: string;
  scripture: unknown;
  reflection: string;
  response: string;
  prayer: string;
  partNumber: number;
  partTitle: string;
  partId?: string;
  partStatus?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  pdfPath?: string | null;
  listenUrl?: string | null;
  watchUrl?: string | null;
  pdfUrl?: string | null;
};

/** Fictional catalog for admin preview / mock engine. */
export const PREVIEW_DEVOTIONS: PublishedDevotion[] = [
  {
    id: "preview_dev_day_1",
    dayNumber: 1,
    title: "Before the Beginning",
    lyrics: "In the quiet before light…",
    thought: "Where do you find yourself before the story opens?",
    scripture: [
      { reference: "Genesis 1:1", text: "In the beginning God created the heavens and the earth.", order: 1 },
    ],
    reflection: "The story does not begin with us.",
    response: "Sit with the silence before the first word.",
    prayer: "Lord, meet me at the beginning.",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
  },
  {
    id: "preview_dev_day_2",
    dayNumber: 2,
    title: "The First Word",
    lyrics: "Then came a word…",
    thought: "What word still echoes?",
    scripture: [
      { reference: "John 1:1", text: "In the beginning was the Word…", order: 1 },
    ],
    reflection: "Speech that creates.",
    response: "Listen for the word spoken over you.",
    prayer: "Speak, Lord.",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
  },
  {
    id: "preview_dev_day_3",
    dayNumber: 3,
    title: "A Quiet Shore",
    lyrics: "Waters gather…",
    thought: "What shore are you standing on?",
    scripture: [
      { reference: "Genesis 1:9", text: "Let the waters under the heavens be gathered…", order: 1 },
    ],
    reflection: "Boundaries that make room for life.",
    response: "Name one boundary that has been gift.",
    prayer: "Gather what is scattered in me.",
    partNumber: 2,
    partTitle: "THE WATERS",
  },
];

async function loadPublishedDevotion(
  dayNumber: number,
  forceMock?: boolean,
  previewCatalog?: PublishedDevotion[],
): Promise<PublishedDevotion | null> {
  if (previewCatalog) {
    return previewCatalog.find((d) => d.dayNumber === dayNumber) ?? null;
  }
  if (useMock(forceMock)) {
    return PREVIEW_DEVOTIONS.find((d) => d.dayNumber === dayNumber) ?? null;
  }
  const row = await prisma.oneStoryDevotion.findFirst({
    where: {
      dayNumber,
      status: "PUBLISHED",
      part: { status: "PUBLISHED" },
    },
    select: {
      id: true,
      dayNumber: true,
      title: true,
      lyrics: true,
      thought: true,
      scripture: true,
      reflection: true,
      response: true,
      prayer: true,
      pdfPath: true,
      part: {
        select: {
          id: true,
          partNumber: true,
          title: true,
          status: true,
          coverImageUrl: true,
          coverImagePath: true,
          songTitle: true,
          audioUrl: true,
          musicVideoUrl: true,
        },
      },
    },
  });
  if (!row) return null;

  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  // Optional multimedia — only when part is published (no draft asset links).
  const multimedia =
    row.part.status === "PUBLISHED"
      ? resolveDevotionEmailMultimedia({
          origin,
          devotionId: row.id,
          partId: row.part.id,
          pdfPath: row.pdfPath,
          audioUrl: row.part.audioUrl,
          musicVideoUrl: row.part.musicVideoUrl,
          preferHostedAudioRoute: Boolean(row.part.audioUrl?.trim()),
        })
      : { listenUrl: null, watchUrl: null, pdfUrl: null };

  return {
    id: row.id,
    dayNumber: row.dayNumber,
    title: row.title,
    lyrics: row.lyrics,
    thought: row.thought,
    scripture: row.scripture,
    reflection: row.reflection,
    response: row.response,
    prayer: row.prayer,
    partNumber: row.part.partNumber,
    partTitle: row.part.title,
    partId: row.part.id,
    partStatus: row.part.status,
    pdfPath: row.pdfPath,
    listenUrl: multimedia.listenUrl ?? null,
    watchUrl: multimedia.watchUrl ?? null,
    pdfUrl: multimedia.pdfUrl ?? null,
  };
}

async function issueUnsubAndManageUrls(subscriptionId: string, forceMock?: boolean): Promise<{
  manageUrl: string;
  unsubscribeUrl: string;
}> {
  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  const manageRaw = generateReaderAuthToken();
  const unsubRaw = generateReaderAuthToken();
  const expiresAt = new Date(Date.now() + ONE_STORY_DELIVERY_UNSUB_TOKEN_TTL_MS);

  if (useMock(forceMock)) {
    mockStoreManageToken(hashReaderAuthToken(manageRaw), {
      subscriptionId,
      purpose: "MANAGE",
      expiresAt,
    });
    mockStoreManageToken(hashReaderAuthToken(unsubRaw), {
      subscriptionId,
      purpose: "UNSUBSCRIBE",
      expiresAt,
    });
  } else {
    await prisma.oneStorySubscriptionManageToken.createMany({
      data: [
        {
          subscriptionId,
          purpose: "MANAGE",
          tokenHash: hashReaderAuthToken(manageRaw),
          expiresAt,
        },
        {
          subscriptionId,
          purpose: "UNSUBSCRIBE",
          tokenHash: hashReaderAuthToken(unsubRaw),
          expiresAt,
        },
      ],
    });
  }

  return {
    manageUrl: `${origin}/subscribe/manage?token=${encodeURIComponent(manageRaw)}`,
    unsubscribeUrl: `${origin}/unsubscribe?token=${encodeURIComponent(unsubRaw)}`,
  };
}

type EligibleSub = {
  id: string;
  email: string;
  firstName: string | null;
  nextDayNumber: number;
  lastDeliveredAt: Date | null;
  nextEligibleAt: Date | null;
  status: string;
};

/**
 * Run one bounded delivery batch.
 * Safe under overlapping invocations via unique (subscriptionId, dayNumber) + leases.
 */
export async function runOneStoryDeliveryBatch(input?: {
  forceMock?: boolean;
  now?: Date;
  batchSize?: number;
  simulateFailure?: "rate_limited" | "provider_temporary" | "network_timeout" | "invalid_address";
  previewCatalog?: PublishedDevotion[];
  /** Limit to specific subscription ids (preview). */
  onlySubscriptionIds?: string[];
}): Promise<SchedulerRunResult> {
  const started = Date.now();
  const now = input?.now ?? new Date();
  const simulated = useMock(input?.forceMock);
  const result: SchedulerRunResult = {
    ok: true,
    simulated,
    claimed: 0,
    accepted: 0,
    failed: 0,
    skipped: 0,
    ambiguous: 0,
    durationMs: 0,
  };

  if (!isOneStoryDailyDeliveryEnabled() && !input?.forceMock) {
    result.ok = false;
    result.errorSummary = getOneStoryDeliveryConfigError() ?? "Delivery disabled.";
    result.durationMs = Date.now() - started;
    return result;
  }

  const configError = getOneStoryDeliveryConfigError();
  if (configError && !input?.forceMock) {
    result.ok = false;
    result.errorSummary = configError;
    result.durationMs = Date.now() - started;
    return result;
  }

  // Recover abandoned leases
  await recoverAbandonedLeases({ forceMock: input?.forceMock, now });

  const eligible = await listEligibleSubscriptions({
    forceMock: input?.forceMock,
    now,
    limit: input?.batchSize ?? ONE_STORY_DELIVERY_BATCH_SIZE,
    onlySubscriptionIds: input?.onlySubscriptionIds,
  });

  for (const sub of eligible) {
    const processed = await processOneSubscription({
      sub,
      now,
      forceMock: input?.forceMock,
      simulateFailure: input?.simulateFailure,
      previewCatalog: input?.previewCatalog,
    });
    result.claimed += processed.claimed;
    result.accepted += processed.accepted;
    result.failed += processed.failed;
    result.skipped += processed.skipped;
    result.ambiguous += processed.ambiguous;
  }

  result.durationMs = Date.now() - started;

  const runId = `run_${Math.random().toString(36).slice(2, 10)}`;
  if (simulated) {
    mockAddSchedulerRun({
      id: runId,
      startedAt: new Date(started),
      finishedAt: new Date(),
      success: result.ok,
      claimed: result.claimed,
      accepted: result.accepted,
      failed: result.failed,
      skipped: result.skipped,
      ambiguous: result.ambiguous,
      durationMs: result.durationMs,
      errorSummary: result.errorSummary ?? null,
      simulated: true,
    });
  } else {
    try {
      await prisma.oneStoryDeliverySchedulerRun.create({
        data: {
          id: runId,
          startedAt: new Date(started),
          finishedAt: new Date(),
          success: result.ok,
          claimed: result.claimed,
          accepted: result.accepted,
          failed: result.failed,
          skipped: result.skipped,
          ambiguous: result.ambiguous,
          durationMs: result.durationMs,
          errorSummary: result.errorSummary,
          simulated: false,
        },
      });
    } catch {
      /* non-fatal */
    }
  }
  result.runId = runId;
  return result;
}

async function recoverAbandonedLeases(input: {
  forceMock?: boolean;
  now: Date;
}): Promise<void> {
  if (useMock(input.forceMock)) {
    for (const d of mockListDeliveries()) {
      if (
        d.state === "PROCESSING" &&
        d.leaseExpiresAt &&
        d.leaseExpiresAt.getTime() <= input.now.getTime()
      ) {
        mockUpdateDelivery(d.id, {
          state: "RETRYABLE_FAILURE",
          failureCategory: "network_timeout",
          failureDetail: "lease expired",
          nextRetryAt: new Date(input.now.getTime() + backoffMs(d.attemptCount)),
        });
      }
    }
    return;
  }
  await prisma.oneStoryDevotionalDelivery.updateMany({
    where: {
      state: "PROCESSING",
      leaseExpiresAt: { lte: input.now },
    },
    data: {
      state: "RETRYABLE_FAILURE",
      failureCategory: "network_timeout",
      failureDetail: "lease expired",
      nextRetryAt: new Date(input.now.getTime() + 60_000),
    },
  });
}

async function listEligibleSubscriptions(input: {
  forceMock?: boolean;
  now: Date;
  limit: number;
  onlySubscriptionIds?: string[];
}): Promise<EligibleSub[]> {
  if (useMock(input.forceMock)) {
    return mockListSubscriptions()
      .filter((s) => s.status === "ACTIVE")
      .filter((s) =>
        input.onlySubscriptionIds
          ? input.onlySubscriptionIds.includes(s.id)
          : true,
      )
      .filter((s) => !s.nextEligibleAt || s.nextEligibleAt.getTime() <= input.now.getTime())
      .slice(0, input.limit)
      .map((s) => ({
        id: s.id,
        email: s.email,
        firstName: s.firstName,
        nextDayNumber: s.nextDayNumber,
        lastDeliveredAt: s.lastDeliveredAt,
        nextEligibleAt: s.nextEligibleAt,
        status: s.status,
      }));
  }

  const rows = await prisma.oneStorySubscription.findMany({
    where: {
      status: "ACTIVE",
      confirmedAt: { not: null },
      suppressedAt: null,
      OR: [{ nextEligibleAt: null }, { nextEligibleAt: { lte: input.now } }],
      ...(input.onlySubscriptionIds
        ? { id: { in: input.onlySubscriptionIds } }
        : {}),
    },
    orderBy: [{ nextEligibleAt: "asc" }, { createdAt: "asc" }],
    take: input.limit,
    select: {
      id: true,
      email: true,
      firstName: true,
      nextDayNumber: true,
      lastDeliveredAt: true,
      nextEligibleAt: true,
      status: true,
    },
  });
  return rows;
}

async function processOneSubscription(input: {
  sub: EligibleSub;
  now: Date;
  forceMock?: boolean;
  simulateFailure?: "rate_limited" | "provider_temporary" | "network_timeout" | "invalid_address";
  previewCatalog?: PublishedDevotion[];
}): Promise<{
  claimed: number;
  accepted: number;
  failed: number;
  skipped: number;
  ambiguous: number;
}> {
  const out = { claimed: 0, accepted: 0, failed: 0, skipped: 0, ambiguous: 0 };
  const { sub, now } = input;

  // Recheck live status (pause/unsub race)
  if (useMock(input.forceMock)) {
    const live = mockGetSubscription(sub.id);
    if (!live || live.status !== "ACTIVE") {
      out.skipped += 1;
      return out;
    }
  } else {
    const live = await prisma.oneStorySubscription.findUnique({
      where: { id: sub.id },
      select: { status: true, suppressedAt: true },
    });
    if (!live || live.status !== "ACTIVE" || live.suppressedAt) {
      out.skipped += 1;
      return out;
    }
  }

  const schedule = isEligibleBySchedule({
    dayNumber: sub.nextDayNumber,
    now,
    lastDeliveredAt: sub.lastDeliveredAt,
    nextEligibleAt: sub.nextEligibleAt,
  });
  if (!schedule.ok) {
    out.skipped += 1;
    return out;
  }

  const devotion = await loadPublishedDevotion(
    sub.nextDayNumber,
    input.forceMock,
    input.previewCatalog,
  );
  if (!devotion) {
    // Waiting for content — do not create failed attempts; preserve cursor.
    out.skipped += 1;
    return out;
  }

  const idempotencyKey = buildDeliveryIdempotencyKey(sub.id, devotion.dayNumber);
  const easternDate = easternCalendarDateKey(now);

  // Existing terminal / in-flight record?
  const existing = useMock(input.forceMock)
    ? mockGetByIdempotency(idempotencyKey) ?? mockGetBySubDay(sub.id, devotion.dayNumber)
    : await prisma.oneStoryDevotionalDelivery.findUnique({
        where: { idempotencyKey },
      });

  if (existing) {
    if (
      existing.state === "ACCEPTED" ||
      existing.state === "DELIVERED" ||
      existing.state === "CANCELLED" ||
      existing.state === "PERMANENT_FAILURE" ||
      existing.state === "AMBIGUOUS"
    ) {
      out.skipped += 1;
      return out;
    }
    if (existing.state === "PROCESSING") {
      out.skipped += 1;
      return out;
    }
    if (
      existing.state === "RETRYABLE_FAILURE" &&
      existing.nextRetryAt &&
      new Date(existing.nextRetryAt).getTime() > now.getTime()
    ) {
      out.skipped += 1;
      return out;
    }
    if (existing.attemptCount >= ONE_STORY_DELIVERY_MAX_ATTEMPTS) {
      out.skipped += 1;
      return out;
    }
  }

  const leaseExpiresAt = new Date(now.getTime() + ONE_STORY_DELIVERY_LEASE_MS);
  const deliveryId = existing?.id ?? `del_${Math.random().toString(36).slice(2, 12)}`;

  // Claim
  if (useMock(input.forceMock)) {
    mockUpsertDelivery({
      id: deliveryId,
      subscriptionId: sub.id,
      devotionId: devotion.id,
      dayNumber: devotion.dayNumber,
      intendedEasternDate: easternDate,
      state: "PROCESSING",
      attemptCount: (existing?.attemptCount ?? 0) + 1,
      idempotencyKey,
      providerMessageId: existing?.providerMessageId ?? null,
      claimedAt: now,
      leaseExpiresAt,
      providerAcceptedAt: null,
      deliveredAt: null,
      failureCategory: null,
      failureDetail: null,
      nextRetryAt: null,
    });
  } else {
    try {
      if (existing) {
        const updated = await prisma.oneStoryDevotionalDelivery.updateMany({
          where: {
            id: existing.id,
            state: { in: ["QUEUED", "RETRYABLE_FAILURE"] },
          },
          data: {
            state: "PROCESSING",
            attemptCount: { increment: 1 },
            claimedAt: now,
            leaseExpiresAt,
            failureCategory: null,
            failureDetail: null,
          },
        });
        if (updated.count !== 1) {
          out.skipped += 1;
          return out;
        }
      } else {
        await prisma.oneStoryDevotionalDelivery.create({
          data: {
            id: deliveryId,
            subscriptionId: sub.id,
            devotionId: devotion.id,
            dayNumber: devotion.dayNumber,
            intendedEasternDate: easternDate,
            state: "PROCESSING",
            attemptCount: 1,
            idempotencyKey,
            claimedAt: now,
            leaseExpiresAt,
          },
        });
      }
    } catch {
      // Unique constraint race — another worker claimed it
      out.skipped += 1;
      return out;
    }
  }
  out.claimed += 1;

  // Final eligibility recheck immediately before provider handoff
  if (useMock(input.forceMock)) {
    const live = mockGetSubscription(sub.id);
    if (!live || live.status !== "ACTIVE") {
      mockUpdateDelivery(deliveryId, { state: "CANCELLED", failureCategory: "subscription_ineligible" });
      out.skipped += 1;
      return out;
    }
  } else {
    const live = await prisma.oneStorySubscription.findUnique({
      where: { id: sub.id },
      select: { status: true },
    });
    if (!live || live.status !== "ACTIVE") {
      await prisma.oneStoryDevotionalDelivery.update({
        where: { id: existing?.id ?? deliveryId },
        data: { state: "CANCELLED", failureCategory: "subscription_ineligible" },
      });
      out.skipped += 1;
      return out;
    }
  }

  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  const links = await issueUnsubAndManageUrls(sub.id, input.forceMock);
  const devotionPath = `/day/${formatDayNumber(devotion.dayNumber)}`;

  const send = await sendOneStoryDevotionEmail({
    to: sub.email,
    idempotencyKey,
    simulateFailure: input.simulateFailure,
    content: {
      firstName: sub.firstName,
      partNumber: devotion.partNumber,
      partTitle: devotion.partTitle,
      dayNumber: devotion.dayNumber,
      title: devotion.title,
      lyrics: devotion.lyrics,
      thought: devotion.thought,
      scripture: normalizeScripturePassages(devotion.scripture),
      reflection: devotion.reflection,
      response: devotion.response,
      prayer: devotion.prayer,
      devotionUrl: `${origin}${devotionPath}`,
      myResponseUrl: `${origin}${devotionPath}#my-response`,
      manageUrl: links.manageUrl,
      unsubscribeUrl: links.unsubscribeUrl,
      siteUrl: origin,
      privacyUrl: `${origin}/privacy`,
      mailingAddress: getConfiguredMailingAddress(),
      multimedia: {
        listenUrl: devotion.listenUrl ?? null,
        watchUrl: devotion.watchUrl ?? null,
        pdfUrl: devotion.pdfUrl ?? null,
      },
    },
  });

  if (send.ok) {
    const nextEligible = nextEasternFiveAm(now);
    if (useMock(input.forceMock)) {
      mockUpdateDelivery(deliveryId, {
        state: "ACCEPTED",
        providerMessageId: send.providerMessageId,
        providerAcceptedAt: now,
        leaseExpiresAt: null,
      });
      mockUpdateSubscription(sub.id, {
        lastDeliveredDay: devotion.dayNumber,
        lastDeliveredAt: now,
        nextDayNumber: devotion.dayNumber + 1,
        nextEligibleAt: nextEligible,
      });
    } else {
      const id = existing?.id ?? deliveryId;
      await prisma.$transaction([
        prisma.oneStoryDevotionalDelivery.update({
          where: { id },
          data: {
            state: "ACCEPTED",
            providerMessageId: send.providerMessageId,
            providerAcceptedAt: now,
            leaseExpiresAt: null,
          },
        }),
        prisma.oneStorySubscription.update({
          where: { id: sub.id },
          data: {
            lastDeliveredDay: devotion.dayNumber,
            lastDeliveredAt: now,
            nextDayNumber: devotion.dayNumber + 1,
            nextEligibleAt: nextEligible,
          },
        }),
      ]);
    }
    out.accepted += 1;
    return out;
  }

  // Failure paths
  if (send.ambiguous) {
    if (useMock(input.forceMock)) {
      mockUpdateDelivery(deliveryId, {
        state: "AMBIGUOUS",
        failureCategory: "ambiguous_acceptance",
        failureDetail: send.detail,
        leaseExpiresAt: null,
      });
    } else {
      await prisma.oneStoryDevotionalDelivery.update({
        where: { id: existing?.id ?? deliveryId },
        data: {
          state: "AMBIGUOUS",
          failureCategory: "ambiguous_acceptance",
          failureDetail: send.detail,
          leaseExpiresAt: null,
        },
      });
    }
    out.ambiguous += 1;
    return out;
  }

  const permanent =
    send.category === "invalid_address" || send.category === "invalid_credentials";
  const attempt = (existing?.attemptCount ?? 0) + 1;

  if (permanent || attempt >= ONE_STORY_DELIVERY_MAX_ATTEMPTS) {
    if (useMock(input.forceMock)) {
      mockUpdateDelivery(deliveryId, {
        state: "PERMANENT_FAILURE",
        failureCategory: send.category,
        failureDetail: send.detail,
        leaseExpiresAt: null,
      });
      if (send.category === "invalid_address") {
        mockUpdateSubscription(sub.id, {
          status: "SUPPRESSED",
          suppressedAt: now,
          suppressReason: "invalid_address",
        });
      }
    } else {
      await prisma.oneStoryDevotionalDelivery.update({
        where: { id: existing?.id ?? deliveryId },
        data: {
          state: "PERMANENT_FAILURE",
          failureCategory: send.category,
          failureDetail: send.detail,
          leaseExpiresAt: null,
        },
      });
      if (send.category === "invalid_address") {
        await prisma.oneStorySubscription.update({
          where: { id: sub.id },
          data: {
            status: "SUPPRESSED",
            suppressedAt: now,
            suppressReason: "invalid_address",
          },
        });
      }
    }
    out.failed += 1;
    return out;
  }

  const nextRetry = new Date(now.getTime() + backoffMs(attempt));
  if (useMock(input.forceMock)) {
    mockUpdateDelivery(deliveryId, {
      state: "RETRYABLE_FAILURE",
      failureCategory: send.category,
      failureDetail: send.detail,
      nextRetryAt: nextRetry,
      leaseExpiresAt: null,
    });
  } else {
    await prisma.oneStoryDevotionalDelivery.update({
      where: { id: existing?.id ?? deliveryId },
      data: {
        state: "RETRYABLE_FAILURE",
        failureCategory: send.category,
        failureDetail: send.detail,
        nextRetryAt: nextRetry,
        leaseExpiresAt: null,
      },
    });
  }
  out.failed += 1;
  return out;
}
