/**
 * Welcome email delivery — separate from devotion ledger and Eastern one-per-day rules.
 * Must never advance nextDayNumber / lastDelivered* / nextEligibleAt.
 *
 * Durable status tracking uses a dedicated welcome ledger (mock now; DB after
 * prepared migration is authorized). Real sending stays mock/blocked by default.
 */

import "server-only";

import { Resend } from "resend";
import { getOutboundEmailBlockReason } from "@/lib/runtime-guards";
import { prisma } from "@/lib/db";
import {
  getOneStoryDeliveryPersistenceMode,
  shouldMockDevotionEmail,
} from "@/lib/one-story/delivery/config";
import { getConfiguredMailingAddress } from "@/lib/one-story/delivery/renderer";
import { getOneStoryEmailReplyTo } from "@/lib/one-story/email/reply-to";
import {
  previewOneStoryWelcomeEmail,
  renderOneStoryWelcomeEmail,
} from "@/lib/one-story/email/welcome-email";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import { ONE_STORY_SUBSCRIPTION_FROM_FALLBACK } from "@/lib/one-story/subscriptions/config";
import {
  absoluteOneStoryCanonicalDayUrl,
  absoluteOneStoryCanonicalEngagingUrl,
  getConfiguredOneStoryPublicOrigin,
} from "@/lib/one-story/site";

export type WelcomeDeliveryState =
  | "QUEUED"
  | "PROCESSING"
  | "ACCEPTED"
  | "RETRYABLE_FAILURE"
  | "PERMANENT_FAILURE"
  | "CANCELLED";

export type MockWelcomeDelivery = {
  id: string;
  subscriptionId: string;
  idempotencyKey: string;
  state: WelcomeDeliveryState;
  attemptCount: number;
  providerMessageId: string | null;
  acceptedAt: Date | null;
  failureCategory: string | null;
  failureDetail: string | null;
  nextRetryAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const welcomeBySub = new Map<string, MockWelcomeDelivery>();
const welcomeMockOutbox: Array<{
  to: string;
  subject: string;
  idempotencyKey: string;
  subscriptionId: string;
}> = [];

export function resetOneStoryWelcomeMockStoreForTests(): void {
  welcomeBySub.clear();
  welcomeMockOutbox.length = 0;
}

export function getOneStoryWelcomeEmailMockOutbox() {
  return welcomeMockOutbox as readonly (typeof welcomeMockOutbox)[number][];
}

export function clearOneStoryWelcomeEmailMockOutbox(): void {
  welcomeMockOutbox.length = 0;
}

export function mockGetWelcomeBySubscription(
  subscriptionId: string,
): MockWelcomeDelivery | null {
  return welcomeBySub.get(subscriptionId) ?? null;
}

export function buildWelcomeIdempotencyKey(subscriptionId: string): string {
  return `os-welcome:${subscriptionId}`;
}

const WELCOME_MAX_ATTEMPTS = 5;

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryDeliveryPersistenceMode(),
  );
}

function backoffMs(attempt: number): number {
  const base = Math.min(60 * 60 * 1000, 1000 * 30 * 2 ** Math.max(0, attempt - 1));
  return base + Math.floor(Math.random() * 5000);
}

function mockUpsertWelcome(
  subscriptionId: string,
  patch: Partial<MockWelcomeDelivery>,
): MockWelcomeDelivery {
  const existing = welcomeBySub.get(subscriptionId);
  const now = new Date();
  if (existing) {
    const next = { ...existing, ...patch, updatedAt: now };
    welcomeBySub.set(subscriptionId, next);
    return next;
  }
  const row: MockWelcomeDelivery = {
    id: `welcome_${subscriptionId}`,
    subscriptionId,
    idempotencyKey: buildWelcomeIdempotencyKey(subscriptionId),
    state: "QUEUED",
    attemptCount: 0,
    providerMessageId: null,
    acceptedAt: null,
    failureCategory: null,
    failureDetail: null,
    nextRetryAt: null,
    createdAt: now,
    updatedAt: now,
    ...patch,
  };
  welcomeBySub.set(subscriptionId, row);
  return row;
}

async function sendWelcomeMessage(input: {
  to: string;
  firstName?: string | null;
  manageUrl: string;
  unsubscribeUrl: string;
  idempotencyKey: string;
  subscriptionId: string;
}): Promise<
  | { ok: true; mocked: boolean; providerMessageId: string }
  | { ok: false; category: string; detail: string; permanent?: boolean }
> {
  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  const rendered = renderOneStoryWelcomeEmail({
    firstName: input.firstName,
    siteUrl: origin,
    guideUrl: absoluteOneStoryCanonicalEngagingUrl(),
    dayOneUrl: absoluteOneStoryCanonicalDayUrl(1),
    signInUrl: `${origin}/sign-in`,
    manageUrl: input.manageUrl,
    unsubscribeUrl: input.unsubscribeUrl,
    mailingAddress: getConfiguredMailingAddress(),
  });

  const from =
    (process.env.ONE_STORY_EMAIL_FROM ?? "").trim() ||
    (shouldMockDevotionEmail() ? ONE_STORY_SUBSCRIPTION_FROM_FALLBACK : "");
  const replyTo = getOneStoryEmailReplyTo();

  if (shouldMockDevotionEmail() || getOutboundEmailBlockReason()) {
    welcomeMockOutbox.push({
      to: input.to,
      subject: rendered.subject,
      idempotencyKey: input.idempotencyKey,
      subscriptionId: input.subscriptionId,
    });
    return {
      ok: true,
      mocked: true,
      providerMessageId: `mock_${input.idempotencyKey.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 48)}`,
    };
  }

  if (!from) {
    return {
      ok: false,
      category: "invalid_credentials",
      detail: "ONE_STORY_EMAIL_FROM missing",
      permanent: true,
    };
  }
  const key = (process.env.ONE_STORY_RESEND_API_KEY ?? "").trim();
  if (!key) {
    return {
      ok: false,
      category: "invalid_credentials",
      detail: "ONE_STORY_RESEND_API_KEY missing",
      permanent: true,
    };
  }

  try {
    // ONE STORY Resend domain: open/click tracking must remain off (domain-level).
    const resend = new Resend(key);
    const { data, error } = await resend.emails.send({
      from,
      to: input.to,
      replyTo,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers: {
        "Referrer-Policy": "no-referrer",
        "X-Entity-Ref-ID": input.idempotencyKey,
      },
    });
    if (error) {
      console.error("[one-story-welcome-email] Resend API error");
      return { ok: false, category: "provider_temporary", detail: "Email delivery failed." };
    }
    return {
      ok: true,
      mocked: false,
      providerMessageId: data?.id ?? `resend_${Date.now()}`,
    };
  } catch {
    console.error("[one-story-welcome-email] send failed");
    return { ok: false, category: "network_timeout", detail: "Email delivery failed." };
  }
}

export type WelcomeDeliverInput = {
  subscriptionId: string;
  email: string;
  firstName?: string | null;
  manageUrl: string;
  unsubscribeUrl: string;
  forceMock?: boolean;
};

/**
 * Attempt welcome send for a confirmed subscription.
 * Idempotent per subscription. Never mutates devotion delivery cursor.
 */
export async function deliverOneStoryWelcomeEmail(
  input: WelcomeDeliverInput,
): Promise<{
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  mocked?: boolean;
}> {
  const idempotencyKey = buildWelcomeIdempotencyKey(input.subscriptionId);
  const mock = useMock(input.forceMock);

  if (mock) {
    const existing = mockGetWelcomeBySubscription(input.subscriptionId);
    if (existing?.state === "ACCEPTED") {
      return { ok: true, skipped: true, reason: "already_accepted", mocked: true };
    }
    if (
      existing?.state === "RETRYABLE_FAILURE" &&
      existing.nextRetryAt &&
      existing.nextRetryAt.getTime() > Date.now()
    ) {
      return { ok: false, skipped: true, reason: "retry_backoff", mocked: true };
    }
    if ((existing?.attemptCount ?? 0) >= WELCOME_MAX_ATTEMPTS) {
      mockUpsertWelcome(input.subscriptionId, {
        state: "PERMANENT_FAILURE",
        failureCategory: "max_attempts",
        failureDetail: "Exceeded welcome send attempts",
      });
      return { ok: false, reason: "max_attempts", mocked: true };
    }

    const attemptCount = (existing?.attemptCount ?? 0) + 1;
    mockUpsertWelcome(input.subscriptionId, {
      state: "PROCESSING",
      attemptCount,
      idempotencyKey,
    });

    const sent = await sendWelcomeMessage({
      to: input.email,
      firstName: input.firstName,
      manageUrl: input.manageUrl,
      unsubscribeUrl: input.unsubscribeUrl,
      idempotencyKey,
      subscriptionId: input.subscriptionId,
    });

    if (sent.ok) {
      mockUpsertWelcome(input.subscriptionId, {
        state: "ACCEPTED",
        providerMessageId: sent.providerMessageId,
        acceptedAt: new Date(),
        failureCategory: null,
        failureDetail: null,
        nextRetryAt: null,
      });
      return { ok: true, mocked: sent.mocked };
    }

    const permanent = Boolean(sent.permanent) || attemptCount >= WELCOME_MAX_ATTEMPTS;
    mockUpsertWelcome(input.subscriptionId, {
      state: permanent ? "PERMANENT_FAILURE" : "RETRYABLE_FAILURE",
      failureCategory: sent.category,
      failureDetail: sent.detail,
      nextRetryAt: permanent ? null : new Date(Date.now() + backoffMs(attemptCount)),
    });
    return { ok: false, reason: sent.category, mocked: true };
  }

  // Database path — requires prepared welcome migration before activation.
  try {
    const existing = await prisma.oneStoryWelcomeDelivery.findUnique({
      where: { subscriptionId: input.subscriptionId },
    });
    if (existing?.state === "ACCEPTED") {
      return { ok: true, skipped: true, reason: "already_accepted" };
    }
    if (
      existing?.state === "RETRYABLE_FAILURE" &&
      existing.nextRetryAt &&
      existing.nextRetryAt.getTime() > Date.now()
    ) {
      return { ok: false, skipped: true, reason: "retry_backoff" };
    }
    if ((existing?.attemptCount ?? 0) >= WELCOME_MAX_ATTEMPTS) {
      await prisma.oneStoryWelcomeDelivery.update({
        where: { subscriptionId: input.subscriptionId },
        data: {
          state: "PERMANENT_FAILURE",
          failureCategory: "max_attempts",
          failureDetail: "Exceeded welcome send attempts",
        },
      });
      return { ok: false, reason: "max_attempts" };
    }

    const attemptCount = (existing?.attemptCount ?? 0) + 1;
    await prisma.oneStoryWelcomeDelivery.upsert({
      where: { subscriptionId: input.subscriptionId },
      create: {
        subscriptionId: input.subscriptionId,
        idempotencyKey,
        state: "PROCESSING",
        attemptCount,
      },
      update: {
        state: "PROCESSING",
        attemptCount,
      },
    });

    const sent = await sendWelcomeMessage({
      to: input.email,
      firstName: input.firstName,
      manageUrl: input.manageUrl,
      unsubscribeUrl: input.unsubscribeUrl,
      idempotencyKey,
      subscriptionId: input.subscriptionId,
    });

    if (sent.ok) {
      await prisma.oneStoryWelcomeDelivery.update({
        where: { subscriptionId: input.subscriptionId },
        data: {
          state: "ACCEPTED",
          providerMessageId: sent.providerMessageId,
          acceptedAt: new Date(),
          failureCategory: null,
          failureDetail: null,
          nextRetryAt: null,
        },
      });
      return { ok: true, mocked: sent.mocked };
    }

    const permanent = Boolean(sent.permanent) || attemptCount >= WELCOME_MAX_ATTEMPTS;
    await prisma.oneStoryWelcomeDelivery.update({
      where: { subscriptionId: input.subscriptionId },
      data: {
        state: permanent ? "PERMANENT_FAILURE" : "RETRYABLE_FAILURE",
        failureCategory: sent.category,
        failureDetail: sent.detail,
        nextRetryAt: permanent ? null : new Date(Date.now() + backoffMs(attemptCount)),
      },
    });
    return { ok: false, reason: sent.category };
  } catch {
    // Migration not applied yet — soft-fail; confirmation must still succeed.
    console.error("[one-story-welcome-email] database ledger unavailable");
    return { ok: false, reason: "ledger_unavailable", skipped: true };
  }
}

/** Admin preview — same template as production welcome. */
export function previewWelcomeDeliveryEmail(input?: {
  firstName?: string | null;
}) {
  return previewOneStoryWelcomeEmail({
    firstName: input?.firstName ?? "Jordan",
    manageUrl: "https://onestoryjourney.com/subscribe/manage?token=preview-nonfunctional",
    unsubscribeUrl: "https://onestoryjourney.com/unsubscribe?token=preview-nonfunctional",
  });
}
