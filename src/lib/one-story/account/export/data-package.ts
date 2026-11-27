import "server-only";

import { prisma } from "@/lib/db";
import {
  getOneStoryAccountPersistenceMode,
  isOneStoryAccountManagementEnabled,
} from "@/lib/one-story/account/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import { PERSONAL_DATA_EXPORT_VERSION } from "@/lib/one-story/account/export/types";
import { mockGetProfile, mockListSessions } from "@/lib/one-story/account/mock-store";
import { collectExportEntries } from "@/lib/one-story/account/export/entries";
import {
  mockListBookmarks,
  mockListProgress,
} from "@/lib/one-story/journey/mock-store";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryAccountPersistenceMode(),
  );
}

/**
 * Complete personal data export (versioned JSON).
 * Distinct from journal-only export. Never includes secrets, tokens, keys,
 * session credentials, or other readers' data.
 */
export async function buildPersonalDataPackage(input: {
  readerId: string;
  forceMock?: boolean;
}): Promise<
  | { ok: true; filename: string; body: string }
  | { ok: false; error: string; status: number }
> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return { ok: false, error: "Account management is not available.", status: 503 };
  }

  const exportedAt = new Date();

  if (useMock(input.forceMock)) {
    const profile = mockGetProfile(input.readerId);
    if (!profile) {
      return { ok: false, error: "Account not found.", status: 404 };
    }
    const { entries } = await collectExportEntries({
      readerId: input.readerId,
      scope: { kind: "all" },
      order: "chronological",
      forceMock: true,
    });
    const progress = mockListProgress(input.readerId);
    const bookmarks = mockListBookmarks(input.readerId);
    const sessions = mockListSessions(input.readerId);

    const body = JSON.stringify(
      {
        schema: "one-story.personal-data-export",
        version: PERSONAL_DATA_EXPORT_VERSION,
        exportedAt: exportedAt.toISOString(),
        note:
          "This package is your complete personal data export. It is distinct from a journal-only export.",
        account: {
          id: profile.id,
          email: profile.email,
          displayName: profile.name,
          createdAt: profile.createdAt.toISOString(),
          updatedAt: profile.updatedAt.toISOString(),
        },
        journalEntries: entries.map((e) => ({
          id: e.id,
          devotionId: e.devotionId,
          dayNumber: e.dayNumber,
          title: e.title,
          partNumber: e.partNumber,
          partTitle: e.partTitle,
          createdAt: e.createdAt,
          updatedAt: e.updatedAt,
          myResponse: e.plaintext,
        })),
        readingProgress: progress.map((p) => ({
          devotionId: p.devotionId,
          firstOpenedAt: p.firstOpenedAt?.toISOString() ?? null,
          lastOpenedAt: p.lastOpenedAt?.toISOString() ?? null,
          completedAt: p.completedAt?.toISOString() ?? null,
        })),
        bookmarks: bookmarks.map((b) => ({
          devotionId: b.devotionId,
          createdAt: b.createdAt.toISOString(),
        })),
        sessions: sessions.map((s) => ({
          publicId: `sess_${s.id.slice(-8)}`,
          createdAt: s.createdAt.toISOString(),
          lastSeenAt: s.lastSeenAt?.toISOString() ?? null,
          expiresAt: s.expiresAt.toISOString(),
          userAgentHint: s.userAgentHint,
        })),
        subscriptions: {
          dailyEmail: null,
          note:
            "Daily email subscriptions are managed separately from this reader-account export. Consent, pause, and unsubscribe remain on the subscription manage flow.",
        },
        excluded: [
          "authentication secrets",
          "passwordless login tokens",
          "session credentials",
          "encryption keys",
          "internal security records",
          "other readers' information",
          "confidential editorial content",
        ],
      },
      null,
      2,
    );

    return {
      ok: true,
      filename: `one-story-my-data-${exportedAt.toISOString().slice(0, 10)}.json`,
      body: `${body}\n`,
    };
  }

  const reader = await prisma.oneStoryReader.findUnique({
    where: { id: input.readerId },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      updatedAt: true,
      emailVerifiedAt: true,
    },
  });
  if (!reader) {
    return { ok: false, error: "Account not found.", status: 404 };
  }

  const { entries } = await collectExportEntries({
    readerId: input.readerId,
    scope: { kind: "all" },
    order: "chronological",
  });

  const [progress, bookmarks, sessions] = await Promise.all([
    prisma.oneStoryReaderProgress.findMany({
      where: { readerId: input.readerId },
      select: {
        devotionId: true,
        firstOpenedAt: true,
        lastOpenedAt: true,
        completedAt: true,
      },
    }),
    prisma.oneStoryReaderBookmark.findMany({
      where: { readerId: input.readerId },
      select: { devotionId: true, createdAt: true },
    }),
    prisma.oneStoryReaderSession.findMany({
      where: { readerId: input.readerId, revokedAt: null },
      select: {
        id: true,
        createdAt: true,
        lastSeenAt: true,
        expiresAt: true,
        userAgentHint: true,
      },
    }),
  ]);

  const body = JSON.stringify(
    {
      schema: "one-story.personal-data-export",
      version: PERSONAL_DATA_EXPORT_VERSION,
      exportedAt: exportedAt.toISOString(),
      note:
        "This package is your complete personal data export. It is distinct from a journal-only export.",
      account: {
        id: reader.id,
        email: reader.email,
        displayName: reader.name,
        emailVerifiedAt: reader.emailVerifiedAt?.toISOString() ?? null,
        createdAt: reader.createdAt.toISOString(),
        updatedAt: reader.updatedAt.toISOString(),
      },
      journalEntries: entries.map((e) => ({
        id: e.id,
        devotionId: e.devotionId,
        dayNumber: e.dayNumber,
        title: e.title,
        partNumber: e.partNumber,
        partTitle: e.partTitle,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        myResponse: e.plaintext,
      })),
      readingProgress: progress.map((p) => ({
        devotionId: p.devotionId,
        firstOpenedAt: p.firstOpenedAt?.toISOString() ?? null,
        lastOpenedAt: p.lastOpenedAt?.toISOString() ?? null,
        completedAt: p.completedAt?.toISOString() ?? null,
      })),
      bookmarks: bookmarks.map((b) => ({
        devotionId: b.devotionId,
        createdAt: b.createdAt.toISOString(),
      })),
      sessions: sessions.map((s) => ({
        publicId: `sess_${s.id.slice(-8)}`,
        createdAt: s.createdAt.toISOString(),
        lastSeenAt: s.lastSeenAt?.toISOString() ?? null,
        expiresAt: s.expiresAt.toISOString(),
        userAgentHint: s.userAgentHint,
      })),
      subscriptions: {
        dailyEmail: null,
        note:
          "Daily email subscriptions are managed separately from this reader-account export. Consent, pause, and unsubscribe remain on the subscription manage flow.",
      },
      excluded: [
        "authentication secrets",
        "passwordless login tokens",
        "session credentials",
        "encryption keys",
        "internal security records",
        "other readers' information",
        "confidential editorial content",
      ],
    },
    null,
    2,
  );

  return {
    ok: true,
    filename: `one-story-my-data-${exportedAt.toISOString().slice(0, 10)}.json`,
    body: `${body}\n`,
  };
}
