import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { getOneStoryDeliveryPersistenceMode } from "@/lib/one-story/delivery/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  mockGetByIdempotency,
  mockHasWebhookEvent,
  mockListDeliveries,
  mockRecordWebhookEvent,
  mockUpdateDelivery,
} from "@/lib/one-story/delivery/mock-store";
import {
  mockGetSubscription,
  mockUpdateSubscription,
} from "@/lib/one-story/subscriptions/mock-store";

/**
 * Resend webhooks use Svix-compatible signing.
 * Verify against ONE_STORY_RESEND_WEBHOOK_SECRET using the raw body.
 * Do not register/activate live webhooks in Phase 5B.
 */

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryDeliveryPersistenceMode(),
  );
}

export function getOneStoryResendWebhookSecret(): string | null {
  const s = process.env.ONE_STORY_RESEND_WEBHOOK_SECRET?.trim() ?? "";
  return s || null;
}

/**
 * Verify Svix-style signature headers.
 * Headers: svix-id, svix-timestamp, svix-signature (v1,<base64>)
 */
export function verifyResendWebhookSignature(input: {
  rawBody: string;
  svixId: string | null;
  svixTimestamp: string | null;
  svixSignature: string | null;
  secret: string;
  nowMs?: number;
}): boolean {
  if (!input.svixId || !input.svixTimestamp || !input.svixSignature) return false;
  const now = input.nowMs ?? Date.now();
  const ts = Number(input.svixTimestamp);
  if (!Number.isFinite(ts)) return false;
  // Replay window: 5 minutes
  if (Math.abs(now / 1000 - ts) > 300) return false;

  const secretBytes = input.secret.startsWith("whsec_")
    ? Buffer.from(input.secret.slice(6), "base64")
    : Buffer.from(input.secret, "utf8");

  const toSign = `${input.svixId}.${input.svixTimestamp}.${input.rawBody}`;
  const expected = createHmac("sha256", secretBytes).update(toSign).digest("base64");

  const signatures = input.svixSignature.split(" ").flatMap((part) => {
    const [ver, sig] = part.split(",");
    return ver === "v1" && sig ? [sig] : [];
  });

  for (const sig of signatures) {
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      if (a.length === b.length && timingSafeEqual(a, b)) return true;
    } catch {
      /* continue */
    }
  }
  return false;
}

export type WebhookProcessResult =
  | { ok: true; duplicate?: boolean; action?: string }
  | { ok: false; error: string; status: number };

/**
 * Process a verified Resend event. Idempotent on provider event id.
 * Never rolls back an accepted cursor on bounce/complaint — suppresses instead.
 */
export async function processOneStoryResendWebhook(input: {
  eventId: string;
  eventType: string;
  providerMessageId?: string | null;
  forceMock?: boolean;
}): Promise<WebhookProcessResult> {
  if (useMock(input.forceMock)) {
    if (!mockRecordWebhookEvent({
      providerEventId: input.eventId,
      eventType: input.eventType,
      providerMessageId: input.providerMessageId ?? null,
      processedAt: new Date(),
    })) {
      return { ok: true, duplicate: true };
    }
  } else {
    try {
      await prisma.oneStoryResendWebhookEvent.create({
        data: {
          providerEventId: input.eventId,
          eventType: input.eventType,
          providerMessageId: input.providerMessageId ?? null,
        },
      });
    } catch {
      return { ok: true, duplicate: true };
    }
  }

  const messageId = input.providerMessageId?.trim();
  if (!messageId) return { ok: true, action: "ignored_no_message" };

  const type = input.eventType.toLowerCase();

  if (type.includes("delivered")) {
    await markDelivered(messageId, input.forceMock);
    return { ok: true, action: "delivered" };
  }

  if (type.includes("bounced") || type.includes("failed") || type.includes("complained")) {
    await suppressFromProviderEvent(messageId, type, input.forceMock);
    return { ok: true, action: "suppressed" };
  }

  // delayed / opened / clicked — no cursor change, no resend
  return { ok: true, action: "recorded" };
}

async function markDelivered(providerMessageId: string, forceMock?: boolean) {
  if (useMock(forceMock)) {
    const hit = mockListDeliveries().find((d) => d.providerMessageId === providerMessageId);
    if (hit && (hit.state === "ACCEPTED" || hit.state === "DELIVERED")) {
      mockUpdateDelivery(hit.id, {
        state: "DELIVERED",
        deliveredAt: new Date(),
      });
    }
    return;
  }
  await prisma.oneStoryDevotionalDelivery.updateMany({
    where: {
      providerMessageId,
      state: { in: ["ACCEPTED", "DELIVERED"] },
    },
    data: { state: "DELIVERED", deliveredAt: new Date() },
  });
}

async function suppressFromProviderEvent(
  providerMessageId: string,
  eventType: string,
  forceMock?: boolean,
) {
  const reason = eventType.includes("complain") ? "spam_complaint" : "permanent_bounce";
  if (useMock(forceMock)) {
    const hit = mockListDeliveries().find((d) => d.providerMessageId === providerMessageId);
    if (!hit) return;
    // Do not roll back cursor — suppress subscription for future sends.
    const sub = mockGetSubscription(hit.subscriptionId);
    if (sub) {
      mockUpdateSubscription(sub.id, {
        status: "SUPPRESSED",
        suppressedAt: new Date(),
        suppressReason: reason,
      });
    }
    if (hit.state !== "ACCEPTED" && hit.state !== "DELIVERED") {
      mockUpdateDelivery(hit.id, {
        state: "PERMANENT_FAILURE",
        failureCategory: reason,
      });
    }
    return;
  }

  const delivery = await prisma.oneStoryDevotionalDelivery.findFirst({
    where: { providerMessageId },
    select: { id: true, subscriptionId: true, state: true },
  });
  if (!delivery) return;

  await prisma.oneStorySubscription.update({
    where: { id: delivery.subscriptionId },
    data: {
      status: "SUPPRESSED",
      suppressedAt: new Date(),
      suppressReason: reason,
    },
  });

  if (delivery.state !== "ACCEPTED" && delivery.state !== "DELIVERED") {
    await prisma.oneStoryDevotionalDelivery.update({
      where: { id: delivery.id },
      data: { state: "PERMANENT_FAILURE", failureCategory: reason },
    });
  }
}

/** Test helper — expose mock webhook presence. */
export function mockWebhookSeen(eventId: string): boolean {
  return mockHasWebhookEvent(eventId);
}

export { mockGetByIdempotency };
