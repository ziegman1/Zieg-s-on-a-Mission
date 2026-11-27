import "server-only";

import { prisma } from "@/lib/db";
import {
  getOneStoryAccountPersistenceMode,
  isOneStoryAccountManagementEnabled,
} from "@/lib/one-story/account/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import { mockDeleteReader } from "@/lib/one-story/account/mock-store";
import { sessionHasFreshAuth } from "@/lib/one-story/account/sessions";
import { clearOneStoryReaderSessionCookie } from "@/lib/one-story/reader-auth/session";
import {
  mockJournalDelete,
  mockJournalListForReader,
} from "@/lib/one-story/journal/mock-store";
import {
  mockListBookmarks,
  mockListProgress,
  mockRemoveBookmark,
  mockSetCompleted,
} from "@/lib/one-story/journey/mock-store";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryAccountPersistenceMode(),
  );
}

/**
 * Permanently delete a ONE STORY reader and owned personal data.
 * Never touches ZOAM User / commerce / devotion content.
 *
 * Backup limitation: removal from application DB does not guarantee immediate
 * erasure from infrastructure backups or logs that may retain metadata.
 */
export async function deleteReaderAccount(input: {
  readerId: string;
  sessionId: string;
  confirmation: string;
  forceMock?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return { ok: false, error: "Account management is not available.", status: 503 };
  }
  if (input.confirmation.trim().toUpperCase() !== "DELETE") {
    return {
      ok: false,
      error: 'Type DELETE to confirm account deletion.',
      status: 400,
    };
  }

  const fresh = await sessionHasFreshAuth({
    sessionId: input.sessionId,
    forceMock: input.forceMock,
  });
  if (!fresh) {
    return {
      ok: false,
      error: "Please re-verify your sign-in before deleting your account.",
      status: 401,
    };
  }

  if (useMock(input.forceMock)) {
    for (const j of mockJournalListForReader(input.readerId)) {
      mockJournalDelete(input.readerId, j.devotionId);
    }
    for (const b of mockListBookmarks(input.readerId)) {
      mockRemoveBookmark(input.readerId, b.devotionId);
    }
    for (const p of mockListProgress(input.readerId)) {
      mockSetCompleted(input.readerId, p.devotionId, false);
    }
    mockDeleteReader(input.readerId);
    await clearOneStoryReaderSessionCookie();
    return { ok: true };
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Invalidate outstanding magic-link challenges for this reader's emails.
      const reader = await tx.oneStoryReader.findUnique({
        where: { id: input.readerId },
        select: { emailNormalized: true },
      });
      if (!reader) throw new Error("missing");

      await tx.oneStoryReaderAuthChallenge.updateMany({
        where: {
          emailNormalized: reader.emailNormalized,
          consumedAt: null,
        },
        data: {
          consumedAt: new Date(),
          blockedReason: "account-deleted",
        },
      });

      await tx.oneStoryReaderEmailChangeChallenge.updateMany({
        where: { readerId: input.readerId, consumedAt: null },
        data: { consumedAt: new Date() },
      });

      // Cascade deletes sessions, journal, progress, bookmarks via FK.
      await tx.oneStoryReader.delete({ where: { id: input.readerId } });
    });
  } catch {
    return { ok: false, error: "Unable to delete account right now.", status: 503 };
  }

  await clearOneStoryReaderSessionCookie();
  return { ok: true };
}

/** Documented boundary: account deletion ≠ email unsubscribe. */
export const ACCOUNT_DELETION_EMAIL_SUBSCRIPTION_NOTE =
  "ONE STORY daily subscriptions maintain separate consent and delivery state from reader accounts. Deleting a reader account does not cancel an independently consented subscription. Unsubscribing does not delete a reader account. Readers control both explicitly.";
