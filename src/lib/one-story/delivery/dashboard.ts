import "server-only";

import { prisma } from "@/lib/db";
import { getOneStoryDeliveryPersistenceMode } from "@/lib/one-story/delivery/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  mockListDeliveries,
  mockListSchedulerRuns,
} from "@/lib/one-story/delivery/mock-store";
import { easternCalendarDateKey } from "@/lib/one-story/delivery/timezone";
import type {
  DeliveryDashboardSnapshot,
  DeliveryRecord,
} from "@/lib/one-story/delivery/types";
import { computeDeliveryReadiness } from "@/lib/one-story/subscriptions/delivery";
import { mockListSubscriptions } from "@/lib/one-story/subscriptions/mock-store";
import type { SubscriptionStatus } from "@/lib/one-story/subscriptions/types";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryDeliveryPersistenceMode(),
  );
}

function toRecord(d: {
  id: string;
  subscriptionId: string;
  devotionId: string;
  dayNumber: number;
  intendedEasternDate: string;
  state: string;
  attemptCount: number;
  idempotencyKey: string;
  providerMessageId: string | null;
  claimedAt: Date | string | null;
  leaseExpiresAt: Date | string | null;
  providerAcceptedAt: Date | string | null;
  deliveredAt: Date | string | null;
  failureCategory: string | null;
  nextRetryAt: Date | string | null;
}): DeliveryRecord {
  const iso = (v: Date | string | null) =>
    v == null ? null : typeof v === "string" ? v : v.toISOString();
  return {
    id: d.id,
    subscriptionId: d.subscriptionId,
    devotionId: d.devotionId,
    dayNumber: d.dayNumber,
    intendedEasternDate: d.intendedEasternDate,
    state: d.state as DeliveryRecord["state"],
    attemptCount: d.attemptCount,
    idempotencyKey: d.idempotencyKey,
    providerMessageId: d.providerMessageId,
    claimedAt: iso(d.claimedAt),
    leaseExpiresAt: iso(d.leaseExpiresAt),
    providerAcceptedAt: iso(d.providerAcceptedAt),
    deliveredAt: iso(d.deliveredAt),
    failureCategory: d.failureCategory,
    nextRetryAt: iso(d.nextRetryAt),
  };
}

export async function getDeliveryDashboardSnapshot(input?: {
  forceMock?: boolean;
  maxPublishedDay?: number;
}): Promise<DeliveryDashboardSnapshot> {
  const now = new Date();
  const todayKey = easternCalendarDateKey(now);
  const maxDay = input?.maxPublishedDay ?? 3;

  if (useMock(input?.forceMock)) {
    const subs = mockListSubscriptions();
    const deliveries = mockListDeliveries();
    const runs = mockListSchedulerRuns();

    let waitingForContent = 0;
    let eligibleNow = 0;
    const positionMap = new Map<number, number>();

    for (const s of subs) {
      if (s.status === "ACTIVE") {
        positionMap.set(s.nextDayNumber, (positionMap.get(s.nextDayNumber) ?? 0) + 1);
        const readiness = computeDeliveryReadiness({
          status: s.status as SubscriptionStatus,
          nextDayNumber: s.nextDayNumber,
          maxPublishedDay: maxDay,
        });
        if (readiness === "waiting_for_content") waitingForContent += 1;
        else if (
          (!s.nextEligibleAt || s.nextEligibleAt.getTime() <= now.getTime()) &&
          readiness === "ready"
        ) {
          eligibleNow += 1;
        }
      }
    }

    const acceptedToday = deliveries.filter(
      (d) =>
        (d.state === "ACCEPTED" || d.state === "DELIVERED") &&
        d.intendedEasternDate === todayKey,
    ).length;
    const deliveredToday = deliveries.filter(
      (d) => d.state === "DELIVERED" && d.intendedEasternDate === todayKey,
    ).length;

    const lastRun = runs[0]
      ? {
          startedAt: runs[0].startedAt.toISOString(),
          finishedAt: runs[0].finishedAt?.toISOString() ?? null,
          success: runs[0].success,
          durationMs: runs[0].durationMs,
          accepted: runs[0].accepted,
          failed: runs[0].failed,
        }
      : null;

    const lastSuccessful = runs.find((r) => r.success);

    return {
      activeSubscribers: subs.filter((s) => s.status === "ACTIVE").length,
      pendingConfirmations: subs.filter((s) => s.status === "PENDING").length,
      paused: subs.filter((s) => s.status === "PAUSED").length,
      suppressed: subs.filter((s) => s.status === "SUPPRESSED").length,
      waitingForContent,
      eligibleNow,
      acceptedToday,
      deliveredToday,
      retryableFailures: deliveries.filter((d) => d.state === "RETRYABLE_FAILURE").length,
      permanentFailures: deliveries.filter((d) => d.state === "PERMANENT_FAILURE").length,
      ambiguous: deliveries.filter((d) => d.state === "AMBIGUOUS").length,
      nextScheduledAt:
        subs
          .filter((s) => s.status === "ACTIVE" && s.nextEligibleAt)
          .map((s) => s.nextEligibleAt!.toISOString())
          .sort()[0] ?? null,
      lastRun,
      lastSuccessfulRunAt: lastSuccessful?.finishedAt?.toISOString() ?? null,
      backlog: deliveries.filter((d) =>
        ["QUEUED", "RETRYABLE_FAILURE", "PROCESSING"].includes(d.state),
      ).length,
      positionDistribution: [...positionMap.entries()]
        .map(([dayNumber, count]) => ({ dayNumber, count }))
        .sort((a, b) => a.dayNumber - b.dayNumber),
      recent: deliveries.slice(0, 40).map(toRecord),
    };
  }

  const [
    activeSubscribers,
    pendingConfirmations,
    paused,
    suppressed,
    acceptedToday,
    deliveredToday,
    retryableFailures,
    permanentFailures,
    ambiguous,
    backlog,
    recent,
    runs,
    activeSubs,
  ] = await Promise.all([
    prisma.oneStorySubscription.count({ where: { status: "ACTIVE" } }),
    prisma.oneStorySubscription.count({ where: { status: "PENDING" } }),
    prisma.oneStorySubscription.count({ where: { status: "PAUSED" } }),
    prisma.oneStorySubscription.count({ where: { status: "SUPPRESSED" } }),
    prisma.oneStoryDevotionalDelivery.count({
      where: {
        intendedEasternDate: todayKey,
        state: { in: ["ACCEPTED", "DELIVERED"] },
      },
    }),
    prisma.oneStoryDevotionalDelivery.count({
      where: { intendedEasternDate: todayKey, state: "DELIVERED" },
    }),
    prisma.oneStoryDevotionalDelivery.count({ where: { state: "RETRYABLE_FAILURE" } }),
    prisma.oneStoryDevotionalDelivery.count({ where: { state: "PERMANENT_FAILURE" } }),
    prisma.oneStoryDevotionalDelivery.count({ where: { state: "AMBIGUOUS" } }),
    prisma.oneStoryDevotionalDelivery.count({
      where: { state: { in: ["QUEUED", "RETRYABLE_FAILURE", "PROCESSING"] } },
    }),
    prisma.oneStoryDevotionalDelivery.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.oneStoryDeliverySchedulerRun.findMany({
      orderBy: { startedAt: "desc" },
      take: 20,
    }),
    prisma.oneStorySubscription.findMany({
      where: { status: "ACTIVE" },
      select: { nextDayNumber: true, nextEligibleAt: true },
      take: 5000,
    }),
  ]);

  const maxPublished =
    (
      await prisma.oneStoryDevotion.findFirst({
        where: { status: "PUBLISHED", part: { status: "PUBLISHED" } },
        orderBy: { dayNumber: "desc" },
        select: { dayNumber: true },
      })
    )?.dayNumber ?? 0;

  let waitingForContent = 0;
  let eligibleNow = 0;
  const positionMap = new Map<number, number>();
  for (const s of activeSubs) {
    positionMap.set(s.nextDayNumber, (positionMap.get(s.nextDayNumber) ?? 0) + 1);
    if (s.nextDayNumber > maxPublished) waitingForContent += 1;
    else if (!s.nextEligibleAt || s.nextEligibleAt.getTime() <= now.getTime()) {
      eligibleNow += 1;
    }
  }

  const last = runs[0];
  const lastSuccessful = runs.find((r) => r.success);

  return {
    activeSubscribers,
    pendingConfirmations,
    paused,
    suppressed,
    waitingForContent,
    eligibleNow,
    acceptedToday,
    deliveredToday,
    retryableFailures,
    permanentFailures,
    ambiguous,
    nextScheduledAt:
      activeSubs
        .map((s) => s.nextEligibleAt?.toISOString())
        .filter(Boolean)
        .sort()[0] ?? null,
    lastRun: last
      ? {
          startedAt: last.startedAt.toISOString(),
          finishedAt: last.finishedAt?.toISOString() ?? null,
          success: last.success,
          durationMs: last.durationMs,
          accepted: last.accepted,
          failed: last.failed,
        }
      : null,
    lastSuccessfulRunAt: lastSuccessful?.finishedAt?.toISOString() ?? null,
    backlog,
    positionDistribution: [...positionMap.entries()]
      .map(([dayNumber, count]) => ({ dayNumber, count }))
      .sort((a, b) => a.dayNumber - b.dayNumber),
    recent: recent.map(toRecord),
  };
}
