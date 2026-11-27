import "server-only";

import { prisma } from "@/lib/db";
import {
  ONE_STORY_READER_AUTH_RETENTION_MS,
  ONE_STORY_READER_TOKEN_TTL_MS,
  normalizeReaderEmail,
} from "@/lib/one-story/reader-auth/config";
import {
  generateReaderAuthToken,
  hashIpForStorage,
  hashReaderAuthToken,
} from "@/lib/one-story/reader-auth/tokens";

export async function createReaderAuthChallenge(input: {
  email: string;
  blockedReason?: string | null;
  requestIp?: string | null;
  nowMs?: number;
  /** When true, apply age eligibility on verify if the reader has none recorded. */
  ageConfirmedPending?: boolean;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const emailNormalized = normalizeReaderEmail(input.email);
  const rawToken = generateReaderAuthToken();
  const tokenHash = hashReaderAuthToken(rawToken);
  const now = input.nowMs ?? Date.now();
  const expiresAt = new Date(now + ONE_STORY_READER_TOKEN_TTL_MS);

  // Concurrent requests: expire prior unused challenges for this email so only
  // freshly issued links remain valid (reduces parallel-link abuse).
  await prisma.oneStoryReaderAuthChallenge.updateMany({
    where: {
      emailNormalized,
      consumedAt: null,
      expiresAt: { gt: new Date(now) },
    },
    data: {
      expiresAt: new Date(now),
      blockedReason: "superseded",
    },
  });

  await prisma.oneStoryReaderAuthChallenge.create({
    data: {
      emailNormalized,
      tokenHash,
      expiresAt,
      blockedReason: input.blockedReason ?? null,
      requestIpHash: hashIpForStorage(input.requestIp),
      ageConfirmedPending: Boolean(input.ageConfirmedPending),
    },
  });

  return { rawToken, expiresAt };
}

export type ConsumeChallengeResult =
  | { ok: true; emailNormalized: string; ageConfirmedPending: boolean }
  | {
      ok: false;
      reason: "invalid" | "expired" | "consumed" | "blocked";
    };

/**
 * Atomic consume: updateMany with consumedAt null prevents replay.
 */
export async function consumeReaderAuthChallenge(
  rawToken: string,
  nowMs = Date.now(),
): Promise<ConsumeChallengeResult> {
  const tokenHash = hashReaderAuthToken(rawToken);
  const now = new Date(nowMs);

  const existing = await prisma.oneStoryReaderAuthChallenge.findUnique({
    where: { tokenHash },
  });
  if (!existing) return { ok: false, reason: "invalid" };
  if (existing.consumedAt) return { ok: false, reason: "consumed" };
  if (existing.expiresAt.getTime() <= nowMs) return { ok: false, reason: "expired" };
  if (existing.blockedReason) return { ok: false, reason: "blocked" };

  const updated = await prisma.oneStoryReaderAuthChallenge.updateMany({
    where: {
      tokenHash,
      consumedAt: null,
      expiresAt: { gt: now },
      blockedReason: null,
    },
    data: { consumedAt: now },
  });

  if (updated.count !== 1) {
    const again = await prisma.oneStoryReaderAuthChallenge.findUnique({
      where: { tokenHash },
    });
    if (again?.consumedAt) return { ok: false, reason: "consumed" };
    if (again && again.expiresAt.getTime() <= nowMs) return { ok: false, reason: "expired" };
    if (again?.blockedReason) return { ok: false, reason: "blocked" };
    return { ok: false, reason: "invalid" };
  }

  return {
    ok: true,
    emailNormalized: existing.emailNormalized,
    ageConfirmedPending: Boolean(existing.ageConfirmedPending),
  };
}

export async function upsertReaderFromVerifiedEmail(
  emailNormalized: string,
  options?: { applyAgeEligibility?: boolean },
) {
  const {
    ONE_STORY_AGE_ELIGIBILITY_VERSION,
    ONE_STORY_AGE_ELIGIBILITY_WORDING,
  } = await import("@/lib/one-story/privacy/consent-copy");
  const ageData =
    options?.applyAgeEligibility
      ? {
          ageConfirmedAt: new Date(),
          ageConfirmationVersion: ONE_STORY_AGE_ELIGIBILITY_VERSION,
          ageConfirmationWording: ONE_STORY_AGE_ELIGIBILITY_WORDING,
        }
      : {};

  const existing = await prisma.oneStoryReader.findUnique({
    where: { emailNormalized },
  });
  if (existing) {
    return prisma.oneStoryReader.update({
      where: { id: existing.id },
      data: {
        emailVerifiedAt: new Date(),
        email: emailNormalized,
        // Never overwrite an existing eligibility record; only set when missing.
        ...(options?.applyAgeEligibility && !existing.ageConfirmedAt ? ageData : {}),
      },
    });
  }
  return prisma.oneStoryReader.create({
    data: {
      email: emailNormalized,
      emailNormalized,
      emailVerifiedAt: new Date(),
      ...ageData,
    },
  });
}

/** Best-effort cleanup of stale challenges and revoked/expired sessions. */
export async function cleanupExpiredReaderAuthArtifacts(nowMs = Date.now()): Promise<void> {
  const cutoff = new Date(nowMs - ONE_STORY_READER_AUTH_RETENTION_MS);
  const now = new Date(nowMs);
  try {
    await prisma.oneStoryReaderAuthChallenge.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: cutoff } }, { consumedAt: { lt: cutoff } }],
      },
    });
    await prisma.oneStoryReaderSession.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: cutoff } }],
      },
    });
  } catch {
    /* non-fatal */
  }
}
