import "server-only";

import { prisma } from "@/lib/db";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  getOneStorySubscriptionConfigError,
  getOneStorySubscriptionPersistenceMode,
  isOneStorySubscriptionsEnabled,
  ONE_STORY_CONSENT_VERSION,
  ONE_STORY_CONSENT_WORDING,
  ONE_STORY_FIRST_NAME_MAX,
  ONE_STORY_SUB_CONFIRM_LIMIT,
  ONE_STORY_SUB_CONFIRM_WINDOW_MS,
  ONE_STORY_SUB_REQUEST_IP_LIMIT,
  ONE_STORY_SUB_REQUEST_LIMIT,
  ONE_STORY_SUB_REQUEST_WINDOW_MS,
  ONE_STORY_SUBSCRIPTION_CONFIRM_TTL_MS,
  ONE_STORY_SUBSCRIPTION_MANAGE_TTL_MS,
  ONE_STORY_SUBSCRIPTION_UNSUB_TTL_MS,
} from "@/lib/one-story/subscriptions/config";
import {
  computeDeliveryReadiness,
  initializeDeliveryCursor,
  nextEasternFiveAm,
} from "@/lib/one-story/subscriptions/delivery";
import { sendOneStorySubscriptionConfirmEmail } from "@/lib/one-story/subscriptions/email";
import { runPostConfirmSideEffects } from "@/lib/one-story/subscriptions/post-confirm";
import { cancelOpenDeliveriesForSubscription } from "@/lib/one-story/delivery/cancel-open";
import {
  mockConsumeConfirm,
  mockConsumeManageToken,
  mockGetByEmail,
  mockGetConfirm,
  mockGetManageToken,
  mockGetSubscription,
  mockListSubscriptions,
  mockStoreConfirm,
  mockStoreManageToken,
  mockUpdateSubscription,
  mockUpsertSubscription,
} from "@/lib/one-story/subscriptions/mock-store";
import type {
  DeliveryReadiness,
  SubscriptionAdminRow,
  SubscriptionPublicView,
  SubscriptionStatus,
} from "@/lib/one-story/subscriptions/types";
import {
  isValidReaderEmail,
  normalizeReaderEmail,
} from "@/lib/one-story/reader-auth/config";
import { checkReaderAuthRateLimit } from "@/lib/one-story/reader-auth/rate-limit";
import {
  generateReaderAuthToken,
  hashIpForStorage,
  hashReaderAuthToken,
} from "@/lib/one-story/reader-auth/tokens";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";

const GENERIC_OK = {
  ok: true as const,
  message: "If that email can receive ONE STORY, a confirmation link is on its way.",
};

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStorySubscriptionPersistenceMode(),
  );
}

function toPublicView(
  row: {
    id: string;
    email: string;
    firstName: string | null;
    status: SubscriptionStatus;
    confirmedAt: Date | null;
    nextDayNumber: number;
    lastDeliveredDay: number | null;
    lastDeliveredAt: Date | null;
    pausedAt: Date | null;
    unsubscribedAt: Date | null;
  },
  maxPublishedDay: number,
): SubscriptionPublicView {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    status: row.status,
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    nextDayNumber: row.nextDayNumber,
    lastDeliveredDay: row.lastDeliveredDay,
    lastDeliveredAt: row.lastDeliveredAt?.toISOString() ?? null,
    deliveryReadiness: computeDeliveryReadiness({
      status: row.status,
      nextDayNumber: row.nextDayNumber,
      maxPublishedDay,
    }),
    pausedAt: row.pausedAt?.toISOString() ?? null,
    unsubscribedAt: row.unsubscribedAt?.toISOString() ?? null,
  };
}

async function maxPublishedDayNumber(forceMock?: boolean): Promise<number> {
  if (forceMock || useMock(forceMock)) {
    // Preview/tests may override via env; default a small published window.
    const raw = process.env.ONE_STORY_PREVIEW_MAX_PUBLISHED_DAY?.trim();
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0) return n;
    }
    return 3;
  }
  try {
    const row = await prisma.oneStoryDevotion.findFirst({
      where: { status: "PUBLISHED", part: { status: "PUBLISHED" } },
      orderBy: { dayNumber: "desc" },
      select: { dayNumber: true },
    });
    return row?.dayNumber ?? 0;
  } catch {
    return 0;
  }
}

async function issueConfirmChallenge(input: {
  subscriptionId: string;
  email: string;
  firstName: string | null;
  requestIp?: string | null;
  forceMock?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const origin = getConfiguredOneStoryPublicOrigin();
  if (!origin && !input.forceMock) {
    return { ok: false, error: "Public origin is not configured.", status: 503 };
  }
  const rawToken = generateReaderAuthToken();
  const tokenHash = hashReaderAuthToken(rawToken);
  const expiresAt = new Date(Date.now() + ONE_STORY_SUBSCRIPTION_CONFIRM_TTL_MS);

  if (useMock(input.forceMock)) {
    mockStoreConfirm(tokenHash, {
      subscriptionId: input.subscriptionId,
      expiresAt,
    });
  } else {
    await prisma.oneStorySubscriptionConfirmChallenge.create({
      data: {
        subscriptionId: input.subscriptionId,
        tokenHash,
        expiresAt,
        requestIpHash: hashIpForStorage(input.requestIp),
      },
    });
  }

  // Intermediate confirm page — GET must not consume the token (scanner-safe).
  const confirmUrl = `${origin ?? "https://onestoryjourney.com"}/subscribe/confirm?token=${encodeURIComponent(rawToken)}`;
  const sent = await sendOneStorySubscriptionConfirmEmail({
    to: input.email,
    firstName: input.firstName,
    confirmUrl,
    expiresHours: Math.round(ONE_STORY_SUBSCRIPTION_CONFIRM_TTL_MS / 3600000),
  });
  if (!sent.ok) {
    return { ok: false, error: "Unable to send confirmation email right now.", status: 503 };
  }
  return { ok: true };
}

/**
 * Request subscription with explicit consent. Does not activate until confirmed.
 * Generic response — no email enumeration.
 */
export async function requestOneStorySubscription(input: {
  email: string;
  firstName?: string | null;
  consent: boolean;
  /** Explicit 18+ confirmation — independent of daily-v1 email consent. */
  ageConfirmed?: boolean;
  consentSource?: string;
  requestIp?: string | null;
  forceMock?: boolean;
}): Promise<typeof GENERIC_OK | { ok: false; error: string; status: number }> {
  if (!isOneStorySubscriptionsEnabled() && !input.forceMock) {
    return { ok: false, error: "Subscriptions are not available.", status: 503 };
  }
  const configError = getOneStorySubscriptionConfigError();
  if (configError && !input.forceMock) {
    return { ok: false, error: configError, status: 503 };
  }

  if (!input.consent) {
    return {
      ok: false,
      error: "Please confirm you would like to receive the daily devotion by email.",
      status: 400,
    };
  }

  if (!input.ageConfirmed) {
    const { AGE_ELIGIBILITY_REQUIRED_MESSAGE } = await import(
      "@/lib/one-story/privacy/age-eligibility"
    );
    return { ok: false, error: AGE_ELIGIBILITY_REQUIRED_MESSAGE, status: 400 };
  }

  const {
    ONE_STORY_AGE_ELIGIBILITY_VERSION,
    ONE_STORY_AGE_ELIGIBILITY_WORDING,
  } = await import("@/lib/one-story/privacy/consent-copy");
  const ageFields = {
    ageConfirmedAt: new Date(),
    ageConfirmationVersion: ONE_STORY_AGE_ELIGIBILITY_VERSION,
    ageConfirmationWording: ONE_STORY_AGE_ELIGIBILITY_WORDING,
  };

  if (!isValidReaderEmail(input.email)) return GENERIC_OK;

  const emailNormalized = normalizeReaderEmail(input.email);
  let firstName = input.firstName?.trim() || null;
  if (firstName && firstName.length > ONE_STORY_FIRST_NAME_MAX) {
    firstName = firstName.slice(0, ONE_STORY_FIRST_NAME_MAX);
  }

  const emailRate = await checkReaderAuthRateLimit({
    key: `os_sub:request:email:${emailNormalized}`,
    limit: ONE_STORY_SUB_REQUEST_LIMIT,
    windowMs: ONE_STORY_SUB_REQUEST_WINDOW_MS,
  });
  if (!emailRate.ok) return GENERIC_OK;

  const ipKey = input.requestIp
    ? `os_sub:request:ip:${hashIpForStorage(input.requestIp)}`
    : "os_sub:request:ip:unknown";
  const ipRate = await checkReaderAuthRateLimit({
    key: ipKey,
    limit: ONE_STORY_SUB_REQUEST_IP_LIMIT,
    windowMs: ONE_STORY_SUB_REQUEST_WINDOW_MS,
  });
  if (!ipRate.ok) return GENERIC_OK;

  if (useMock(input.forceMock)) {
    const existing = mockGetByEmail(emailNormalized);
    if (existing?.status === "SUPPRESSED") return GENERIC_OK;
    if (existing?.status === "ACTIVE" || existing?.status === "PAUSED") {
      // Already confirmed — do not flood; generic OK, no new email.
      return GENERIC_OK;
    }
    const row = mockUpsertSubscription({
      email: emailNormalized,
      emailNormalized,
      firstName,
      status: "PENDING",
      consentAt: new Date(),
      consentSource: input.consentSource ?? "subscribe_form",
      consentVersion: ONE_STORY_CONSENT_VERSION,
      consentWording: ONE_STORY_CONSENT_WORDING,
      ...ageFields,
    });
    // Clear prior unsubscribe markers on renewed consent request.
    mockUpdateSubscription(row.id, {
      unsubscribedAt: null,
      pausedAt: null,
      status: "PENDING",
      confirmedAt: null,
      firstName,
    });
    const issued = await issueConfirmChallenge({
      subscriptionId: row.id,
      email: emailNormalized,
      firstName,
      requestIp: input.requestIp,
      forceMock: true,
    });
    if (!issued.ok) return issued;
    return GENERIC_OK;
  }

  const existing = await prisma.oneStorySubscription.findUnique({
    where: { emailNormalized },
  });
  if (existing?.status === "SUPPRESSED") return GENERIC_OK;
  if (existing?.status === "ACTIVE" || existing?.status === "PAUSED") {
    return GENERIC_OK;
  }

  const row = existing
    ? await prisma.oneStorySubscription.update({
        where: { id: existing.id },
        data: {
          email: emailNormalized,
          firstName,
          status: "PENDING",
          consentAt: new Date(),
          consentSource: input.consentSource ?? "subscribe_form",
          consentVersion: ONE_STORY_CONSENT_VERSION,
          consentWording: ONE_STORY_CONSENT_WORDING,
          ...ageFields,
          confirmedAt: null,
          unsubscribedAt: null,
          pausedAt: null,
        },
      })
    : await prisma.oneStorySubscription.create({
        data: {
          email: emailNormalized,
          emailNormalized,
          firstName,
          status: "PENDING",
          consentAt: new Date(),
          consentSource: input.consentSource ?? "subscribe_form",
          consentVersion: ONE_STORY_CONSENT_VERSION,
          consentWording: ONE_STORY_CONSENT_WORDING,
          ...ageFields,
          nextDayNumber: 1,
        },
      });

  const issued = await issueConfirmChallenge({
    subscriptionId: row.id,
    email: emailNormalized,
    firstName,
    requestIp: input.requestIp,
  });
  if (!issued.ok) return issued;
  return GENERIC_OK;
}

/** Inspect token for landing page — does not consume (scanner-safe). */
export async function peekSubscriptionConfirmToken(input: {
  token: string;
  forceMock?: boolean;
}): Promise<{ ok: true; emailHint: string } | { ok: false; error: string }> {
  const tokenHash = hashReaderAuthToken(input.token.trim());
  if (useMock(input.forceMock)) {
    const challenge = mockGetConfirm(tokenHash);
    if (!challenge || challenge.consumedAt || challenge.expiresAt.getTime() <= Date.now()) {
      return { ok: false, error: "This confirmation link is invalid or has expired." };
    }
    const sub = mockGetSubscription(challenge.subscriptionId);
    return { ok: true, emailHint: maskEmail(sub?.email ?? "") };
  }
  const challenge = await prisma.oneStorySubscriptionConfirmChallenge.findUnique({
    where: { tokenHash },
    include: { subscription: { select: { email: true } } },
  });
  if (
    !challenge ||
    challenge.consumedAt ||
    challenge.expiresAt.getTime() <= Date.now()
  ) {
    return { ok: false, error: "This confirmation link is invalid or has expired." };
  }
  return { ok: true, emailHint: maskEmail(challenge.subscription.email) };
}

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "your email";
  const visible = user.slice(0, 1);
  return `${visible}•••@${domain}`;
}

/**
 * Explicit POST confirmation — consumes token atomically and activates subscription.
 */
export async function confirmOneStorySubscription(input: {
  token: string;
  requestIp?: string | null;
  forceMock?: boolean;
}): Promise<
  | { ok: true; subscription: SubscriptionPublicView }
  | { ok: false; error: string; status: number }
> {
  if (!isOneStorySubscriptionsEnabled() && !input.forceMock) {
    return { ok: false, error: "Subscriptions are not available.", status: 503 };
  }

  const verifyKey = input.requestIp
    ? `os_sub:confirm:ip:${hashIpForStorage(input.requestIp)}`
    : "os_sub:confirm:ip:unknown";
  const rate = await checkReaderAuthRateLimit({
    key: verifyKey,
    limit: ONE_STORY_SUB_CONFIRM_LIMIT,
    windowMs: ONE_STORY_SUB_CONFIRM_WINDOW_MS,
  });
  if (!rate.ok) {
    return { ok: false, error: "Too many attempts. Please try again later.", status: 429 };
  }

  const token = input.token.trim();
  if (!token || token.length > 256) {
    return { ok: false, error: "This confirmation link is invalid or has expired.", status: 400 };
  }
  const tokenHash = hashReaderAuthToken(token);
  const maxDay = await maxPublishedDayNumber(input.forceMock);
  const cursor = initializeDeliveryCursor();

  if (useMock(input.forceMock)) {
    const challenge = mockConsumeConfirm(tokenHash);
    if (!challenge) {
      return {
        ok: false,
        error: "This confirmation link is invalid or has expired.",
        status: 400,
      };
    }
    const updated = mockUpdateSubscription(challenge.subscriptionId, {
      status: "ACTIVE",
      confirmedAt: new Date(),
      nextDayNumber: cursor.nextDayNumber,
      lastDeliveredDay: null,
      lastDeliveredAt: null,
      nextEligibleAt: cursor.nextEligibleAt,
      unsubscribedAt: null,
      pausedAt: null,
    });
    if (!updated) {
      return { ok: false, error: "Subscription not found.", status: 404 };
    }
    await runPostConfirmSideEffects({
      subscriptionId: updated.id,
      forceMock: true,
    }).catch(() => undefined);
    const refreshed = mockGetSubscription(updated.id) ?? updated;
    return { ok: true, subscription: toPublicView(refreshed, maxDay) };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const challenge = await tx.oneStorySubscriptionConfirmChallenge.findUnique({
        where: { tokenHash },
      });
      if (
        !challenge ||
        challenge.consumedAt ||
        challenge.expiresAt.getTime() <= Date.now()
      ) {
        return null;
      }
      await tx.oneStorySubscriptionConfirmChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      });
      return tx.oneStorySubscription.update({
        where: { id: challenge.subscriptionId },
        data: {
          status: "ACTIVE",
          confirmedAt: new Date(),
          nextDayNumber: cursor.nextDayNumber,
          lastDeliveredDay: null,
          lastDeliveredAt: null,
          nextEligibleAt: cursor.nextEligibleAt,
          unsubscribedAt: null,
          pausedAt: null,
        },
      });
    });
    if (!result) {
      return {
        ok: false,
        error: "This confirmation link is invalid or has expired.",
        status: 400,
      };
    }
    await runPostConfirmSideEffects({
      subscriptionId: result.id,
    }).catch(() => undefined);
    const latest = await prisma.oneStorySubscription.findUnique({
      where: { id: result.id },
    });
    const row = latest ?? result;
    return {
      ok: true,
      subscription: toPublicView(
        {
          ...row,
          status: row.status as SubscriptionStatus,
        },
        maxDay,
      ),
    };
  } catch {
    return { ok: false, error: "Unable to confirm subscription right now.", status: 503 };
  }
}

export async function createSubscriptionManageToken(input: {
  subscriptionId: string;
  purpose: "MANAGE" | "UNSUBSCRIBE" | "REACTIVATE";
  forceMock?: boolean;
}): Promise<{ rawToken: string; expiresAt: Date } | null> {
  const rawToken = generateReaderAuthToken();
  const tokenHash = hashReaderAuthToken(rawToken);
  const ttl =
    input.purpose === "UNSUBSCRIBE"
      ? ONE_STORY_SUBSCRIPTION_UNSUB_TTL_MS
      : ONE_STORY_SUBSCRIPTION_MANAGE_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);

  if (useMock(input.forceMock)) {
    mockStoreManageToken(tokenHash, {
      subscriptionId: input.subscriptionId,
      purpose: input.purpose,
      expiresAt,
    });
    return { rawToken, expiresAt };
  }
  await prisma.oneStorySubscriptionManageToken.create({
    data: {
      subscriptionId: input.subscriptionId,
      purpose: input.purpose,
      tokenHash,
      expiresAt,
    },
  });
  return { rawToken, expiresAt };
}

export async function resolveManageToken(input: {
  token: string;
  purpose?: string | string[];
  consume?: boolean;
  forceMock?: boolean;
}): Promise<{ subscriptionId: string; purpose: string } | null> {
  const tokenHash = hashReaderAuthToken(input.token.trim());
  const purposes = input.purpose
    ? Array.isArray(input.purpose)
      ? input.purpose
      : [input.purpose]
    : null;

  if (useMock(input.forceMock)) {
    const row = input.consume
      ? mockConsumeManageToken(tokenHash)
      : mockGetManageToken(tokenHash);
    if (!row || (!input.consume && (row.consumedAt || row.expiresAt.getTime() <= Date.now()))) {
      return null;
    }
    if (purposes && !purposes.includes(row.purpose)) return null;
    return { subscriptionId: row.subscriptionId, purpose: row.purpose };
  }

  if (input.consume) {
    const row = await prisma.oneStorySubscriptionManageToken.findUnique({
      where: { tokenHash },
    });
    if (!row || row.consumedAt || row.expiresAt.getTime() <= Date.now()) return null;
    if (purposes && !purposes.includes(row.purpose)) return null;
    await prisma.oneStorySubscriptionManageToken.update({
      where: { id: row.id },
      data: { consumedAt: new Date() },
    });
    return { subscriptionId: row.subscriptionId, purpose: row.purpose };
  }

  const row = await prisma.oneStorySubscriptionManageToken.findUnique({
    where: { tokenHash },
  });
  if (!row || row.consumedAt || row.expiresAt.getTime() <= Date.now()) return null;
  if (purposes && !purposes.includes(row.purpose)) return null;
  return { subscriptionId: row.subscriptionId, purpose: row.purpose };
}

export async function getSubscriptionView(input: {
  subscriptionId: string;
  forceMock?: boolean;
}): Promise<SubscriptionPublicView | null> {
  const maxDay = await maxPublishedDayNumber(input.forceMock);
  if (useMock(input.forceMock)) {
    const row = mockGetSubscription(input.subscriptionId);
    return row ? toPublicView(row, maxDay) : null;
  }
  const row = await prisma.oneStorySubscription.findUnique({
    where: { id: input.subscriptionId },
  });
  if (!row) return null;
  return toPublicView({ ...row, status: row.status as SubscriptionStatus }, maxDay);
}

export async function pauseSubscription(input: {
  subscriptionId: string;
  forceMock?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const result = await setStatus(input.subscriptionId, "PAUSED", input.forceMock, {
    pausedAt: new Date(),
  });
  if (result.ok) {
    await cancelOpenDeliveriesForSubscription({
      subscriptionId: input.subscriptionId,
      forceMock: input.forceMock,
    }).catch(() => undefined);
  }
  return result;
}

export async function resumeSubscription(input: {
  subscriptionId: string;
  forceMock?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  // Resume becomes eligible at the next Eastern 5:00 AM — never same-day catch-up.
  return setStatus(input.subscriptionId, "ACTIVE", input.forceMock, {
    pausedAt: null,
    nextEligibleAt: nextEasternFiveAm(new Date()),
  });
}

export async function unsubscribeSubscription(input: {
  subscriptionId: string;
  forceMock?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const result = await setStatus(input.subscriptionId, "UNSUBSCRIBED", input.forceMock, {
    unsubscribedAt: new Date(),
    pausedAt: null,
  });
  if (result.ok) {
    await cancelOpenDeliveriesForSubscription({
      subscriptionId: input.subscriptionId,
      forceMock: input.forceMock,
    }).catch(() => undefined);
  }
  return result;
}

export async function updateSubscriptionFirstName(input: {
  subscriptionId: string;
  firstName: string | null;
  forceMock?: boolean;
}): Promise<{ ok: true; firstName: string | null } | { ok: false; error: string; status: number }> {
  let firstName = input.firstName?.trim() || null;
  if (firstName && firstName.length > ONE_STORY_FIRST_NAME_MAX) {
    return { ok: false, error: "First name is too long.", status: 400 };
  }
  if (useMock(input.forceMock)) {
    const row = mockUpdateSubscription(input.subscriptionId, { firstName });
    if (!row) return { ok: false, error: "Not found.", status: 404 };
    return { ok: true, firstName };
  }
  await prisma.oneStorySubscription.update({
    where: { id: input.subscriptionId },
    data: { firstName },
  });
  return { ok: true, firstName };
}

async function setStatus(
  subscriptionId: string,
  status: SubscriptionStatus,
  forceMock: boolean | undefined,
  extra: Record<string, Date | null | undefined>,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  if (!isOneStorySubscriptionsEnabled() && !forceMock) {
    return { ok: false, error: "Subscriptions are not available.", status: 503 };
  }
  if (useMock(forceMock)) {
    const row = mockGetSubscription(subscriptionId);
    if (!row) return { ok: false, error: "Not found.", status: 404 };
    if (row.status === "SUPPRESSED" && status !== "SUPPRESSED") {
      return {
        ok: false,
        error: "This subscription is suppressed and cannot be changed here.",
        status: 403,
      };
    }
    mockUpdateSubscription(subscriptionId, { status, ...extra });
    return { ok: true };
  }
  const row = await prisma.oneStorySubscription.findUnique({
    where: { id: subscriptionId },
    select: { status: true },
  });
  if (!row) return { ok: false, error: "Not found.", status: 404 };
  if (row.status === "SUPPRESSED" && status !== "SUPPRESSED") {
    return {
      ok: false,
      error: "This subscription is suppressed and cannot be changed here.",
      status: 403,
    };
  }
  await prisma.oneStorySubscription.update({
    where: { id: subscriptionId },
    data: { status, ...extra },
  });
  return { ok: true };
}

/** Admin aggregates — never includes journal or reading behavior. */
export async function getSubscriptionAdminSummary(forceMock?: boolean): Promise<{
  counts: Record<SubscriptionStatus | "WAITING_FOR_CONTENT", number>;
  rows: SubscriptionAdminRow[];
}> {
  const maxDay = await maxPublishedDayNumber(forceMock);
  const emptyCounts: Record<SubscriptionStatus | "WAITING_FOR_CONTENT", number> = {
    PENDING: 0,
    ACTIVE: 0,
    PAUSED: 0,
    UNSUBSCRIBED: 0,
    SUPPRESSED: 0,
    WAITING_FOR_CONTENT: 0,
  };

  if (useMock(forceMock)) {
    const list = mockListSubscriptions();
    for (const row of list) {
      emptyCounts[row.status] += 1;
      const readiness = computeDeliveryReadiness({
        status: row.status,
        nextDayNumber: row.nextDayNumber,
        maxPublishedDay: maxDay,
      });
      if (readiness === "waiting_for_content" && row.status === "ACTIVE") {
        emptyCounts.WAITING_FOR_CONTENT += 1;
      }
    }
    return {
      counts: emptyCounts,
      rows: list.map((row) => ({
        ...toPublicView(row, maxDay),
        consentAt: row.consentAt?.toISOString() ?? null,
        consentSource: row.consentSource,
        consentVersion: row.consentVersion,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        suppressedAt: row.suppressedAt?.toISOString() ?? null,
        suppressReason: row.suppressReason,
      })),
    };
  }

  const list = await prisma.oneStorySubscription.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  for (const row of list) {
    const status = row.status as SubscriptionStatus;
    emptyCounts[status] += 1;
    if (
      computeDeliveryReadiness({
        status,
        nextDayNumber: row.nextDayNumber,
        maxPublishedDay: maxDay,
      }) === "waiting_for_content" &&
      status === "ACTIVE"
    ) {
      emptyCounts.WAITING_FOR_CONTENT += 1;
    }
  }
  return {
    counts: emptyCounts,
    rows: list.map((row) => ({
      ...toPublicView({ ...row, status: row.status as SubscriptionStatus }, maxDay),
      consentAt: row.consentAt?.toISOString() ?? null,
      consentSource: row.consentSource,
      consentVersion: row.consentVersion,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      suppressedAt: row.suppressedAt?.toISOString() ?? null,
      suppressReason: row.suppressReason,
    })),
  };
}

export function deliveryReadinessLabel(r: DeliveryReadiness): string {
  if (r === "waiting_for_content") return "Waiting for content";
  if (r === "ready") return "Ready";
  return "Not deliverable";
}
