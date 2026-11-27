import "server-only";

import { prisma } from "@/lib/db";
import {
  getOneStoryAccountPersistenceMode,
  isOneStoryAccountManagementEnabled,
  ONE_STORY_EMAIL_CHANGE_TTL_MS,
} from "@/lib/one-story/account/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  mockConsumeEmailChange,
  mockFindProfileByEmail,
  mockGetProfile,
  mockStoreEmailChange,
  mockUpdateEmail,
} from "@/lib/one-story/account/mock-store";
import { sessionHasFreshAuth } from "@/lib/one-story/account/sessions";
import {
  isValidReaderEmail,
  normalizeReaderEmail,
} from "@/lib/one-story/reader-auth/config";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";
import {
  generateReaderAuthToken,
  hashReaderAuthToken,
} from "@/lib/one-story/reader-auth/tokens";
import { sendOneStoryReaderMagicLinkEmail } from "@/lib/one-story/reader-auth/email";
import {
  getOwnerTestingAuthRedemptionBlockReason,
  isOneStoryOwnerTestingEnabled,
} from "@/lib/one-story/owner-testing/config";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryAccountPersistenceMode(),
  );
}

const GENERIC_OK = {
  ok: true as const,
  message: "If that email can be used, a verification link is on its way.",
};

/**
 * Start email change. Requires fresh auth. Never reveals whether the new email is taken.
 * Does not merge or touch ZOAM User rows.
 */
export async function requestReaderEmailChange(input: {
  readerId: string;
  sessionId: string;
  newEmail: string;
  forceMock?: boolean;
}): Promise<typeof GENERIC_OK | { ok: false; error: string; status: number }> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return { ok: false, error: "Account management is not available.", status: 503 };
  }
  const fresh = await sessionHasFreshAuth({
    sessionId: input.sessionId,
    forceMock: input.forceMock,
  });
  if (!fresh) {
    return {
      ok: false,
      error: "Please re-verify your sign-in before changing email.",
      status: 401,
    };
  }
  if (!isValidReaderEmail(input.newEmail)) return GENERIC_OK;

  const newEmailNormalized = normalizeReaderEmail(input.newEmail);

  // Restricted owner-testing: never allow an email change that would leave the allowlist
  // (or expand access for a non-allowlisted replacement address).
  if (isOneStoryOwnerTestingEnabled() && !input.forceMock) {
    const block = getOwnerTestingAuthRedemptionBlockReason(newEmailNormalized);
    if (block) return GENERIC_OK;
  }

  const origin = getConfiguredOneStoryPublicOrigin();
  if (!origin && !input.forceMock) {
    return { ok: false, error: "Public origin is not configured.", status: 503 };
  }

  if (useMock(input.forceMock)) {
    const profile = mockGetProfile(input.readerId);
    if (!profile) return GENERIC_OK;
    if (profile.emailNormalized === newEmailNormalized) return GENERIC_OK;
    const taken = mockFindProfileByEmail(newEmailNormalized);
    if (taken && taken.id !== input.readerId) {
      // Generic — still mock a "sent" response without a working link.
      return GENERIC_OK;
    }
    const raw = generateReaderAuthToken();
    mockStoreEmailChange(raw, {
      readerId: input.readerId,
      newEmail: newEmailNormalized,
      expiresAt: new Date(Date.now() + ONE_STORY_EMAIL_CHANGE_TTL_MS),
    });
    await sendOneStoryReaderMagicLinkEmail({
      to: newEmailNormalized,
      verifyUrl: `${origin ?? "https://onestoryjourney.com"}/account/verify-email?token=${encodeURIComponent(raw)}`,
      expiresMinutes: 30,
    });
    return GENERIC_OK;
  }

  const reader = await prisma.oneStoryReader.findUnique({
    where: { id: input.readerId },
    select: { emailNormalized: true },
  });
  if (!reader) return GENERIC_OK;
  if (reader.emailNormalized === newEmailNormalized) return GENERIC_OK;

  const conflict = await prisma.oneStoryReader.findUnique({
    where: { emailNormalized: newEmailNormalized },
    select: { id: true },
  });
  if (conflict) return GENERIC_OK;

  const rawToken = generateReaderAuthToken();
  const tokenHash = hashReaderAuthToken(rawToken);
  const expiresAt = new Date(Date.now() + ONE_STORY_EMAIL_CHANGE_TTL_MS);

  await prisma.oneStoryReaderEmailChangeChallenge.create({
    data: {
      readerId: input.readerId,
      newEmail: newEmailNormalized,
      newEmailNormalized,
      tokenHash,
      expiresAt,
    },
  });

  await sendOneStoryReaderMagicLinkEmail({
    to: newEmailNormalized,
    verifyUrl: `${origin}/account/verify-email?token=${encodeURIComponent(rawToken)}`,
    expiresMinutes: 30,
  });

  return GENERIC_OK;
}

export async function confirmReaderEmailChange(input: {
  token: string;
  forceMock?: boolean;
}): Promise<
  | { ok: true; email: string; previousEmail: string }
  | { ok: false; error: string; status: number }
> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return { ok: false, error: "Account management is not available.", status: 503 };
  }

  if (useMock(input.forceMock)) {
    const consumed = mockConsumeEmailChange(input.token.trim());
    if (!consumed) {
      return { ok: false, error: "This link is invalid or has expired.", status: 400 };
    }
    const profile = mockGetProfile(consumed.readerId);
    const previous = profile?.email ?? "";
    mockUpdateEmail(consumed.readerId, consumed.newEmail);
    // Notify previous address (mocked outbox via magic-link sender shape — no working login).
    if (previous) {
      await sendOneStoryReaderMagicLinkEmail({
        to: previous,
        verifyUrl: "notice://email-changed",
        expiresMinutes: 0,
      });
    }
    return { ok: true, email: consumed.newEmail, previousEmail: previous };
  }

  const tokenHash = hashReaderAuthToken(input.token.trim());
  const challenge = await prisma.oneStoryReaderEmailChangeChallenge.findUnique({
    where: { tokenHash },
  });
  if (!challenge || challenge.consumedAt || challenge.expiresAt.getTime() <= Date.now()) {
    return { ok: false, error: "This link is invalid or has expired.", status: 400 };
  }

  const conflict = await prisma.oneStoryReader.findFirst({
    where: {
      emailNormalized: challenge.newEmailNormalized,
      id: { not: challenge.readerId },
    },
    select: { id: true },
  });
  if (conflict) {
    return { ok: false, error: "This link is invalid or has expired.", status: 400 };
  }

  if (isOneStoryOwnerTestingEnabled() && !input.forceMock) {
    const block = getOwnerTestingAuthRedemptionBlockReason(challenge.newEmailNormalized);
    if (block) {
      return { ok: false, error: "This link is invalid or has expired.", status: 400 };
    }
  }

  const previous = await prisma.oneStoryReader.findUnique({
    where: { id: challenge.readerId },
    select: { email: true },
  });

  await prisma.$transaction([
    prisma.oneStoryReaderEmailChangeChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    }),
    prisma.oneStoryReader.update({
      where: { id: challenge.readerId },
      data: {
        email: challenge.newEmailNormalized,
        emailNormalized: challenge.newEmailNormalized,
        emailVerifiedAt: new Date(),
      },
    }),
  ]);

  if (previous?.email) {
    await sendOneStoryReaderMagicLinkEmail({
      to: previous.email,
      verifyUrl: "notice://email-changed",
      expiresMinutes: 0,
    });
  }

  return {
    ok: true,
    email: challenge.newEmailNormalized,
    previousEmail: previous?.email ?? "",
  };
}
