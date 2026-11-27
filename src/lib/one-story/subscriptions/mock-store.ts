import type { SubscriptionStatus } from "@/lib/one-story/subscriptions/types";

export type MockSubscription = {
  id: string;
  email: string;
  emailNormalized: string;
  firstName: string | null;
  status: SubscriptionStatus;
  consentAt: Date | null;
  consentSource: string | null;
  consentVersion: string | null;
  consentWording: string | null;
  ageConfirmedAt: Date | null;
  ageConfirmationVersion: string | null;
  ageConfirmationWording: string | null;
  confirmedAt: Date | null;
  nextDayNumber: number;
  lastDeliveredDay: number | null;
  lastDeliveredAt: Date | null;
  nextEligibleAt: Date | null;
  pausedAt: Date | null;
  unsubscribedAt: Date | null;
  suppressedAt: Date | null;
  suppressReason: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MockConfirmChallenge = {
  id: string;
  subscriptionId: string;
  tokenHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
};

export type MockManageToken = {
  id: string;
  subscriptionId: string;
  purpose: string;
  tokenHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
};

const subscriptions = new Map<string, MockSubscription>();
const byEmail = new Map<string, string>();
const confirms = new Map<string, MockConfirmChallenge>();
const manageTokens = new Map<string, MockManageToken>();

export function resetOneStorySubscriptionMockStoreForTests(): void {
  subscriptions.clear();
  byEmail.clear();
  confirms.clear();
  manageTokens.clear();
}

export function mockListSubscriptions(): MockSubscription[] {
  return [...subscriptions.values()].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

export function mockGetSubscription(id: string): MockSubscription | null {
  return subscriptions.get(id) ?? null;
}

export function mockGetByEmail(emailNormalized: string): MockSubscription | null {
  const id = byEmail.get(emailNormalized);
  return id ? subscriptions.get(id) ?? null : null;
}

export function mockUpsertSubscription(input: {
  id?: string;
  email: string;
  emailNormalized: string;
  firstName?: string | null;
  status: SubscriptionStatus;
  consentAt?: Date | null;
  consentSource?: string | null;
  consentVersion?: string | null;
  consentWording?: string | null;
  ageConfirmedAt?: Date | null;
  ageConfirmationVersion?: string | null;
  ageConfirmationWording?: string | null;
}): MockSubscription {
  const existing = mockGetByEmail(input.emailNormalized);
  const now = new Date();
  if (existing) {
    const next: MockSubscription = {
      ...existing,
      email: input.email,
      firstName: input.firstName !== undefined ? input.firstName : existing.firstName,
      status: input.status,
      consentAt: input.consentAt ?? existing.consentAt,
      consentSource: input.consentSource ?? existing.consentSource,
      consentVersion: input.consentVersion ?? existing.consentVersion,
      consentWording: input.consentWording ?? existing.consentWording,
      ageConfirmedAt: input.ageConfirmedAt ?? existing.ageConfirmedAt,
      ageConfirmationVersion:
        input.ageConfirmationVersion ?? existing.ageConfirmationVersion,
      ageConfirmationWording:
        input.ageConfirmationWording ?? existing.ageConfirmationWording,
      updatedAt: now,
    };
    subscriptions.set(existing.id, next);
    return next;
  }
  const id = input.id ?? `sub_${Math.random().toString(36).slice(2, 12)}`;
  const row: MockSubscription = {
    id,
    email: input.email,
    emailNormalized: input.emailNormalized,
    firstName: input.firstName ?? null,
    status: input.status,
    consentAt: input.consentAt ?? now,
    consentSource: input.consentSource ?? "subscribe_form",
    consentVersion: input.consentVersion ?? null,
    consentWording: input.consentWording ?? null,
    ageConfirmedAt: input.ageConfirmedAt ?? null,
    ageConfirmationVersion: input.ageConfirmationVersion ?? null,
    ageConfirmationWording: input.ageConfirmationWording ?? null,
    confirmedAt: null,
    nextDayNumber: 1,
    lastDeliveredDay: null,
    lastDeliveredAt: null,
    nextEligibleAt: null,
    pausedAt: null,
    unsubscribedAt: null,
    suppressedAt: null,
    suppressReason: null,
    createdAt: now,
    updatedAt: now,
  };
  subscriptions.set(id, row);
  byEmail.set(input.emailNormalized, id);
  return row;
}

export function mockUpdateSubscription(
  id: string,
  patch: Partial<MockSubscription>,
): MockSubscription | null {
  const row = subscriptions.get(id);
  if (!row) return null;
  const next = { ...row, ...patch, updatedAt: new Date() };
  subscriptions.set(id, next);
  return next;
}

export function mockStoreConfirm(tokenHash: string, data: {
  subscriptionId: string;
  expiresAt: Date;
}): MockConfirmChallenge {
  const row: MockConfirmChallenge = {
    id: `cc_${Math.random().toString(36).slice(2, 10)}`,
    subscriptionId: data.subscriptionId,
    tokenHash,
    expiresAt: data.expiresAt,
    consumedAt: null,
  };
  confirms.set(tokenHash, row);
  return row;
}

export function mockGetConfirm(tokenHash: string): MockConfirmChallenge | null {
  return confirms.get(tokenHash) ?? null;
}

export function mockConsumeConfirm(tokenHash: string): MockConfirmChallenge | null {
  const row = confirms.get(tokenHash);
  if (!row || row.consumedAt || row.expiresAt.getTime() <= Date.now()) return null;
  const next = { ...row, consumedAt: new Date() };
  confirms.set(tokenHash, next);
  return next;
}

export function mockStoreManageToken(tokenHash: string, data: {
  subscriptionId: string;
  purpose: string;
  expiresAt: Date;
}): MockManageToken {
  const row: MockManageToken = {
    id: `mt_${Math.random().toString(36).slice(2, 10)}`,
    subscriptionId: data.subscriptionId,
    purpose: data.purpose,
    tokenHash,
    expiresAt: data.expiresAt,
    consumedAt: null,
  };
  manageTokens.set(tokenHash, row);
  return row;
}

export function mockGetManageToken(tokenHash: string): MockManageToken | null {
  return manageTokens.get(tokenHash) ?? null;
}

export function mockConsumeManageToken(tokenHash: string): MockManageToken | null {
  const row = manageTokens.get(tokenHash);
  if (!row || row.consumedAt || row.expiresAt.getTime() <= Date.now()) return null;
  const next = { ...row, consumedAt: new Date() };
  manageTokens.set(tokenHash, next);
  return next;
}

/** Seed fictional admin/preview scenarios. */
export function seedSubscriptionPreviewScenario(scenario: string): string {
  resetOneStorySubscriptionMockStoreForTests();
  const base = {
    email: "subscriber.preview@example.local",
    emailNormalized: "subscriber.preview@example.local",
    firstName: "Jordan",
    consentAt: new Date(),
    consentSource: "preview",
    consentVersion: "daily-v1",
    consentWording: "I would like to receive the daily ONE STORY devotional by email.",
  };

  if (scenario === "new" || scenario === "pending") {
    const row = mockUpsertSubscription({ ...base, status: "PENDING" });
    return row.id;
  }
  if (scenario === "confirmed" || scenario === "active") {
    const row = mockUpsertSubscription({ ...base, status: "ACTIVE" });
    mockUpdateSubscription(row.id, {
      confirmedAt: new Date(),
      nextDayNumber: 1,
      nextEligibleAt: new Date(),
    });
    return row.id;
  }
  if (scenario === "paused") {
    const row = mockUpsertSubscription({ ...base, status: "PAUSED" });
    mockUpdateSubscription(row.id, {
      confirmedAt: new Date(),
      pausedAt: new Date(),
      nextDayNumber: 4,
      lastDeliveredDay: 3,
      lastDeliveredAt: new Date(Date.now() - 86400000),
    });
    return row.id;
  }
  if (scenario === "resumed") {
    const row = mockUpsertSubscription({ ...base, status: "ACTIVE" });
    mockUpdateSubscription(row.id, {
      confirmedAt: new Date(),
      nextDayNumber: 4,
      lastDeliveredDay: 3,
      lastDeliveredAt: new Date(Date.now() - 86400000),
      pausedAt: null,
    });
    return row.id;
  }
  if (scenario === "unsubscribed") {
    const row = mockUpsertSubscription({ ...base, status: "UNSUBSCRIBED" });
    mockUpdateSubscription(row.id, {
      confirmedAt: new Date(),
      unsubscribedAt: new Date(),
      nextDayNumber: 5,
      lastDeliveredDay: 4,
    });
    return row.id;
  }
  if (scenario === "suppressed") {
    const row = mockUpsertSubscription({ ...base, status: "SUPPRESSED" });
    mockUpdateSubscription(row.id, {
      confirmedAt: new Date(),
      suppressedAt: new Date(),
      suppressReason: "preview-hard-bounce",
    });
    return row.id;
  }
  if (scenario === "waiting") {
    const row = mockUpsertSubscription({ ...base, status: "ACTIVE" });
    mockUpdateSubscription(row.id, {
      confirmedAt: new Date(),
      nextDayNumber: 999,
      lastDeliveredDay: 3,
      lastDeliveredAt: new Date(),
    });
    return row.id;
  }
  if (scenario === "duplicate") {
    const row = mockUpsertSubscription({ ...base, status: "ACTIVE" });
    mockUpdateSubscription(row.id, { confirmedAt: new Date(), nextDayNumber: 2 });
    return row.id;
  }
  if (scenario === "expired") {
    const row = mockUpsertSubscription({ ...base, status: "PENDING" });
    mockStoreConfirm("expired_hash", {
      subscriptionId: row.id,
      expiresAt: new Date(Date.now() - 60_000),
    });
    return row.id;
  }
  if (scenario === "delivery-failure") {
    const row = mockUpsertSubscription({ ...base, status: "ACTIVE" });
    mockUpdateSubscription(row.id, {
      confirmedAt: new Date(),
      nextDayNumber: 1,
    });
    return row.id;
  }

  const row = mockUpsertSubscription({ ...base, status: "PENDING" });
  return row.id;
}
