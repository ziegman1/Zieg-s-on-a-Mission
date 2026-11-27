/**
 * Process-local account mock for admin preview / unit tests.
 * Never writes to the shared production database.
 */

export type MockReaderProfile = {
  id: string;
  email: string;
  emailNormalized: string;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MockSessionRow = {
  id: string;
  readerId: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  lastSeenAt: Date | null;
  freshUntil: Date | null;
  userAgentHint: string | null;
};

const profiles = new Map<string, MockReaderProfile>();
const sessions = new Map<string, MockSessionRow>();
const emailChangeTokens = new Map<
  string,
  { readerId: string; newEmail: string; expiresAt: Date; consumed: boolean }
>();

export function resetOneStoryAccountMockStoreForTests(): void {
  profiles.clear();
  sessions.clear();
  emailChangeTokens.clear();
}

export function mockEnsureProfile(input: {
  id: string;
  email: string;
  name?: string | null;
}): MockReaderProfile {
  const existing = profiles.get(input.id);
  if (existing) return existing;
  const now = new Date();
  const row: MockReaderProfile = {
    id: input.id,
    email: input.email,
    emailNormalized: input.email.trim().toLowerCase(),
    name: input.name ?? null,
    createdAt: now,
    updatedAt: now,
  };
  profiles.set(input.id, row);
  return row;
}

export function mockGetProfile(id: string): MockReaderProfile | null {
  return profiles.get(id) ?? null;
}

export function mockUpdateDisplayName(id: string, name: string | null): MockReaderProfile | null {
  const row = profiles.get(id);
  if (!row) return null;
  const next = { ...row, name, updatedAt: new Date() };
  profiles.set(id, next);
  return next;
}

export function mockUpdateEmail(id: string, email: string): MockReaderProfile | null {
  const row = profiles.get(id);
  if (!row) return null;
  const next = {
    ...row,
    email,
    emailNormalized: email.trim().toLowerCase(),
    updatedAt: new Date(),
  };
  profiles.set(id, next);
  return next;
}

export function mockFindProfileByEmail(emailNormalized: string): MockReaderProfile | null {
  for (const p of profiles.values()) {
    if (p.emailNormalized === emailNormalized) return p;
  }
  return null;
}

export function mockListSessions(readerId: string): MockSessionRow[] {
  return [...sessions.values()]
    .filter((s) => s.readerId === readerId && !s.revokedAt)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function mockCreateSession(input: {
  id: string;
  readerId: string;
  userAgentHint?: string | null;
}): MockSessionRow {
  const now = new Date();
  const row: MockSessionRow = {
    id: input.id,
    readerId: input.readerId,
    createdAt: now,
    expiresAt: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
    revokedAt: null,
    lastSeenAt: now,
    freshUntil: new Date(now.getTime() + 15 * 60 * 1000),
    userAgentHint: input.userAgentHint ?? "Web browser",
  };
  sessions.set(row.id, row);
  return row;
}

export function mockRevokeSession(sessionId: string): void {
  const row = sessions.get(sessionId);
  if (!row) return;
  sessions.set(sessionId, { ...row, revokedAt: new Date() });
}

export function mockRevokeOtherSessions(readerId: string, keepId: string): number {
  let n = 0;
  for (const [id, row] of sessions) {
    if (row.readerId === readerId && id !== keepId && !row.revokedAt) {
      sessions.set(id, { ...row, revokedAt: new Date() });
      n += 1;
    }
  }
  return n;
}

export function mockGetSession(sessionId: string): MockSessionRow | null {
  return sessions.get(sessionId) ?? null;
}

export function mockSetFresh(sessionId: string, until: Date): void {
  const row = sessions.get(sessionId);
  if (!row) return;
  sessions.set(sessionId, { ...row, freshUntil: until });
}

export function mockStoreEmailChange(token: string, data: {
  readerId: string;
  newEmail: string;
  expiresAt: Date;
}): void {
  emailChangeTokens.set(token, { ...data, consumed: false });
}

export function mockConsumeEmailChange(token: string) {
  const row = emailChangeTokens.get(token);
  if (!row || row.consumed || row.expiresAt.getTime() <= Date.now()) return null;
  emailChangeTokens.set(token, { ...row, consumed: true });
  return row;
}

export function mockDeleteReader(readerId: string): void {
  profiles.delete(readerId);
  for (const [id, s] of sessions) {
    if (s.readerId === readerId) sessions.delete(id);
  }
  for (const [tok, c] of emailChangeTokens) {
    if (c.readerId === readerId) emailChangeTokens.delete(tok);
  }
}
