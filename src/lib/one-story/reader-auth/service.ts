import "server-only";

import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";
import {
  cleanupExpiredReaderAuthArtifacts,
  consumeReaderAuthChallenge,
  createReaderAuthChallenge,
  upsertReaderFromVerifiedEmail,
} from "@/lib/one-story/reader-auth/challenges";
import {
  getOneStoryReaderAuthConfigError,
  isOneStoryReaderAuthEnabled,
  isValidReaderEmail,
  normalizeReaderEmail,
  ONE_STORY_READER_REQUEST_IP_LIMIT,
  ONE_STORY_READER_REQUEST_LIMIT,
  ONE_STORY_READER_REQUEST_WINDOW_MS,
  ONE_STORY_READER_TOKEN_TTL_MS,
  ONE_STORY_READER_VERIFY_LIMIT,
  ONE_STORY_READER_VERIFY_WINDOW_MS,
} from "@/lib/one-story/reader-auth/config";
import {
  getOwnerTestingAuthRedemptionBlockReason,
  isEmailOnOwnerTestingAllowlist,
  isOneStoryOwnerTestingEnabled,
  isOwnerTestingAuthAllowlistOnly,
} from "@/lib/one-story/owner-testing/config";
import { sendOneStoryReaderMagicLinkEmail } from "@/lib/one-story/reader-auth/email";
import {
  checkReaderAuthRateLimit,
  cleanupExpiredReaderAuthRateBuckets,
} from "@/lib/one-story/reader-auth/rate-limit";
import {
  createAndSetOneStoryReaderSession,
  signOutOneStoryReaderSession,
} from "@/lib/one-story/reader-auth/session";
import { hashIpForStorage } from "@/lib/one-story/reader-auth/tokens";

const GENERIC_REQUEST_OK = {
  ok: true as const,
  message: "If that email address works for ONE STORY, a sign-in link is on its way.",
};

async function opportunisticCleanup(): Promise<void> {
  await Promise.all([
    cleanupExpiredReaderAuthArtifacts().catch(() => undefined),
    cleanupExpiredReaderAuthRateBuckets().catch(() => undefined),
  ]);
}

export async function requestOneStoryReaderMagicLink(input: {
  email: string;
  requestIp?: string | null;
  /** Explicit 18+ confirmation from the form (unchecked by default). */
  ageConfirmed?: boolean;
}): Promise<
  | typeof GENERIC_REQUEST_OK
  | { ok: false; error: string; status: number }
> {
  const configError = getOneStoryReaderAuthConfigError();
  if (configError) {
    return { ok: false, error: configError, status: 503 };
  }

  void opportunisticCleanup();

  if (!isValidReaderEmail(input.email)) {
    // Generic — do not teach attackers which formats we accept beyond basic UX.
    return GENERIC_REQUEST_OK;
  }

  const emailNormalized = normalizeReaderEmail(input.email);

  const { readerNeedsAgeEligibilityByEmail, AGE_ELIGIBILITY_REQUIRED_MESSAGE } =
    await import("@/lib/one-story/privacy/age-eligibility");
  const needsAge = await readerNeedsAgeEligibilityByEmail(emailNormalized);
  if (needsAge && !input.ageConfirmed) {
    return { ok: false, error: AGE_ELIGIBILITY_REQUIRED_MESSAGE, status: 400 };
  }

  // Owner-testing mode: only allowlisted emails receive magic links (opaque otherwise).
  if (
    isOneStoryOwnerTestingEnabled() &&
    isOwnerTestingAuthAllowlistOnly() &&
    !isEmailOnOwnerTestingAllowlist(emailNormalized)
  ) {
    return GENERIC_REQUEST_OK;
  }

  const emailRate = await checkReaderAuthRateLimit({
    key: `request:email:${emailNormalized}`,
    limit: ONE_STORY_READER_REQUEST_LIMIT,
    windowMs: ONE_STORY_READER_REQUEST_WINDOW_MS,
  });
  if (!emailRate.ok) {
    // Generic body whether limited or infrastructure unavailable (no enumeration).
    return GENERIC_REQUEST_OK;
  }

  const ipKey = input.requestIp
    ? `request:ip:${hashIpForStorage(input.requestIp)}`
    : "request:ip:unknown";
  const ipRate = await checkReaderAuthRateLimit({
    key: ipKey,
    limit: ONE_STORY_READER_REQUEST_IP_LIMIT,
    windowMs: ONE_STORY_READER_REQUEST_WINDOW_MS,
  });
  if (!ipRate.ok) return GENERIC_REQUEST_OK;

  // Same email may exist on ZOAM User — identities stay separate; no collision block.

  const origin = getConfiguredOneStoryPublicOrigin();
  if (!origin) {
    return { ok: false, error: "Public origin is not configured.", status: 503 };
  }

  const { rawToken, expiresAt } = await createReaderAuthChallenge({
    email: emailNormalized,
    requestIp: input.requestIp,
    ageConfirmedPending: Boolean(needsAge && input.ageConfirmed),
  });

  // Intermediate confirm page — GET by email scanners must not consume the token.
  // Token stays in query for email clients; verify page sets Referrer-Policy: no-referrer.
  const verifyUrl = `${origin}/sign-in/verify?token=${encodeURIComponent(rawToken)}`;
  const expiresMinutes = Math.max(
    1,
    Math.round((expiresAt.getTime() - Date.now()) / 60000) ||
      Math.round(ONE_STORY_READER_TOKEN_TTL_MS / 60000),
  );

  const sent = await sendOneStoryReaderMagicLinkEmail({
    to: emailNormalized,
    verifyUrl,
    expiresMinutes,
  });
  if (!sent.ok) {
    return { ok: false, error: "Unable to send sign-in email right now.", status: 503 };
  }

  return GENERIC_REQUEST_OK;
}

export async function confirmOneStoryReaderMagicLink(input: {
  token: string;
  requestIp?: string | null;
}): Promise<
  | { ok: true }
  | { ok: false; error: string; status: number; reason?: string }
> {
  if (!isOneStoryReaderAuthEnabled()) {
    return { ok: false, error: "Reader authentication is disabled.", status: 503 };
  }
  const configError = getOneStoryReaderAuthConfigError();
  if (configError) {
    return { ok: false, error: configError, status: 503 };
  }

  const token = input.token.trim();
  if (!token || token.length > 256) {
    return { ok: false, error: "This sign-in link is invalid or has expired.", status: 400 };
  }

  const verifyKey = input.requestIp
    ? `verify:ip:${hashIpForStorage(input.requestIp)}`
    : "verify:ip:unknown";
  const rate = await checkReaderAuthRateLimit({
    key: verifyKey,
    limit: ONE_STORY_READER_VERIFY_LIMIT,
    windowMs: ONE_STORY_READER_VERIFY_WINDOW_MS,
  });
  if (!rate.ok) {
    // Fail closed on both limit and infrastructure unavailability.
    return { ok: false, error: "Too many attempts. Please try again later.", status: 429 };
  }

  // Consume first so tokens remain single-use even when later rejected by allowlist.
  const consumed = await consumeReaderAuthChallenge(token);
  if (!consumed.ok) {
    return {
      ok: false,
      error: "This sign-in link is invalid or has expired.",
      status: 400,
      reason: consumed.reason,
    };
  }

  // Re-check allowlist at redemption when owner-testing restricted mode is active.
  // Covers allowlist removal between issuance and confirm; empty allowlist fails closed.
  const redemptionBlock = getOwnerTestingAuthRedemptionBlockReason(
    consumed.emailNormalized,
  );
  if (redemptionBlock) {
    return {
      ok: false,
      error: "This sign-in link is invalid or has expired.",
      status: 400,
      reason: redemptionBlock,
    };
  }

  const reader = await upsertReaderFromVerifiedEmail(consumed.emailNormalized, {
    applyAgeEligibility: consumed.ageConfirmedPending,
  });
  const set = await createAndSetOneStoryReaderSession({
    readerId: reader.id,
    email: reader.email,
    requestIp: input.requestIp,
  });
  if (!set) {
    return { ok: false, error: "Unable to establish a secure session.", status: 503 };
  }
  return { ok: true };
}

export async function signOutOneStoryReader(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  return signOutOneStoryReaderSession();
}
