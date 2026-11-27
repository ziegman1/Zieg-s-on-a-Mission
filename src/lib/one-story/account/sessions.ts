import "server-only";

import { prisma } from "@/lib/db";
import {
  getOneStoryAccountPersistenceMode,
  isOneStoryAccountManagementEnabled,
  ONE_STORY_FRESH_AUTH_WINDOW_MS,
} from "@/lib/one-story/account/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  mockGetSession,
  mockListSessions,
  mockRevokeOtherSessions,
  mockRevokeSession,
  mockSetFresh,
} from "@/lib/one-story/account/mock-store";
import {
  clearOneStoryReaderSessionCookie,
  revokeOneStoryReaderSession,
} from "@/lib/one-story/reader-auth/session";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryAccountPersistenceMode(),
  );
}

export type SessionListItem = {
  /** Opaque public id — not the raw cookie token. */
  publicId: string;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
  userAgentHint: string | null;
  isCurrent: boolean;
};

function publicSessionId(id: string): string {
  // Short non-credential display id (not usable as auth token).
  return `sess_${id.slice(-8)}`;
}

export async function listReaderSessions(input: {
  readerId: string;
  currentSessionId: string;
  forceMock?: boolean;
}): Promise<SessionListItem[]> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) return [];

  if (useMock(input.forceMock)) {
    return mockListSessions(input.readerId).map((s) => ({
      publicId: publicSessionId(s.id),
      createdAt: s.createdAt.toISOString(),
      lastSeenAt: s.lastSeenAt?.toISOString() ?? null,
      expiresAt: s.expiresAt.toISOString(),
      userAgentHint: s.userAgentHint,
      isCurrent: s.id === input.currentSessionId,
    }));
  }

  const rows = await prisma.oneStoryReaderSession.findMany({
    where: {
      readerId: input.readerId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      lastSeenAt: true,
      expiresAt: true,
      userAgentHint: true,
    },
  });

  return rows.map((s) => ({
    publicId: publicSessionId(s.id),
    createdAt: s.createdAt.toISOString(),
    lastSeenAt: s.lastSeenAt?.toISOString() ?? null,
    expiresAt: s.expiresAt.toISOString(),
    userAgentHint: s.userAgentHint,
    isCurrent: s.id === input.currentSessionId,
  }));
}

export async function resolveSessionIdFromPublicId(input: {
  readerId: string;
  publicId: string;
  forceMock?: boolean;
}): Promise<string | null> {
  const suffix = input.publicId.replace(/^sess_/, "");
  if (useMock(input.forceMock)) {
    const hit = mockListSessions(input.readerId).find((s) => s.id.endsWith(suffix));
    return hit?.id ?? null;
  }
  const rows = await prisma.oneStoryReaderSession.findMany({
    where: { readerId: input.readerId, revokedAt: null },
    select: { id: true },
  });
  return rows.find((r) => r.id.endsWith(suffix))?.id ?? null;
}

export async function revokeReaderSession(input: {
  readerId: string;
  sessionId: string;
  currentSessionId: string;
  forceMock?: boolean;
}): Promise<{ ok: true; signedOutCurrent: boolean } | { ok: false; error: string; status: number }> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return { ok: false, error: "Account management is not available.", status: 503 };
  }

  if (useMock(input.forceMock)) {
    const row = mockGetSession(input.sessionId);
    if (!row || row.readerId !== input.readerId) {
      return { ok: false, error: "Session not found.", status: 404 };
    }
    mockRevokeSession(input.sessionId);
    const signedOutCurrent = input.sessionId === input.currentSessionId;
    if (signedOutCurrent) await clearOneStoryReaderSessionCookie();
    return { ok: true, signedOutCurrent };
  }

  const updated = await prisma.oneStoryReaderSession.updateMany({
    where: {
      id: input.sessionId,
      readerId: input.readerId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
  if (updated.count !== 1) {
    return { ok: false, error: "Session not found.", status: 404 };
  }
  const signedOutCurrent = input.sessionId === input.currentSessionId;
  if (signedOutCurrent) await clearOneStoryReaderSessionCookie();
  return { ok: true, signedOutCurrent };
}

export async function revokeOtherReaderSessions(input: {
  readerId: string;
  currentSessionId: string;
  forceMock?: boolean;
}): Promise<{ ok: true; revoked: number } | { ok: false; error: string; status: number }> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return { ok: false, error: "Account management is not available.", status: 503 };
  }
  if (useMock(input.forceMock)) {
    const revoked = mockRevokeOtherSessions(input.readerId, input.currentSessionId);
    return { ok: true, revoked };
  }
  const result = await prisma.oneStoryReaderSession.updateMany({
    where: {
      readerId: input.readerId,
      revokedAt: null,
      id: { not: input.currentSessionId },
    },
    data: { revokedAt: new Date() },
  });
  return { ok: true, revoked: result.count };
}

export async function revokeAllReaderSessions(input: {
  readerId: string;
  forceMock?: boolean;
}): Promise<void> {
  if (useMock(input.forceMock)) {
    for (const s of mockListSessions(input.readerId)) mockRevokeSession(s.id);
    await clearOneStoryReaderSessionCookie();
    return;
  }
  await prisma.oneStoryReaderSession.updateMany({
    where: { readerId: input.readerId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await clearOneStoryReaderSessionCookie();
}

export async function sessionHasFreshAuth(input: {
  sessionId: string;
  forceMock?: boolean;
}): Promise<boolean> {
  if (useMock(input.forceMock)) {
    const row = mockGetSession(input.sessionId);
    return Boolean(row?.freshUntil && row.freshUntil.getTime() > Date.now());
  }
  const row = await prisma.oneStoryReaderSession.findUnique({
    where: { id: input.sessionId },
    select: { freshUntil: true, revokedAt: true },
  });
  if (!row || row.revokedAt) return false;
  return Boolean(row.freshUntil && row.freshUntil.getTime() > Date.now());
}

/** Extend fresh-auth after a successful re-verification magic-link style confirm. */
export async function markSessionFresh(input: {
  sessionId: string;
  forceMock?: boolean;
}): Promise<void> {
  const until = new Date(Date.now() + ONE_STORY_FRESH_AUTH_WINDOW_MS);
  if (useMock(input.forceMock)) {
    mockSetFresh(input.sessionId, until);
    return;
  }
  await prisma.oneStoryReaderSession.updateMany({
    where: { id: input.sessionId, revokedAt: null },
    data: { freshUntil: until, lastSeenAt: new Date() },
  });
}

export async function touchSessionLastSeen(sessionId: string): Promise<void> {
  try {
    await prisma.oneStoryReaderSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { lastSeenAt: new Date() },
    });
  } catch {
    /* non-fatal */
  }
}

export { revokeOneStoryReaderSession };
