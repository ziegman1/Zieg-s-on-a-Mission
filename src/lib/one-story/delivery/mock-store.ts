import type { DeliveryState, FailureCategory } from "@/lib/one-story/delivery/types";

export type MockDelivery = {
  id: string;
  subscriptionId: string;
  devotionId: string;
  dayNumber: number;
  intendedEasternDate: string;
  state: DeliveryState;
  attemptCount: number;
  idempotencyKey: string;
  providerMessageId: string | null;
  claimedAt: Date | null;
  leaseExpiresAt: Date | null;
  providerAcceptedAt: Date | null;
  deliveredAt: Date | null;
  failureCategory: FailureCategory | string | null;
  failureDetail: string | null;
  nextRetryAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MockSchedulerRun = {
  id: string;
  startedAt: Date;
  finishedAt: Date | null;
  success: boolean;
  claimed: number;
  accepted: number;
  failed: number;
  skipped: number;
  ambiguous: number;
  durationMs: number | null;
  errorSummary: string | null;
  simulated: boolean;
};

export type MockWebhookEvent = {
  providerEventId: string;
  eventType: string;
  providerMessageId: string | null;
  processedAt: Date;
};

const deliveries = new Map<string, MockDelivery>();
const byIdempotency = new Map<string, string>();
const bySubDay = new Map<string, string>();
const runs: MockSchedulerRun[] = [];
const webhookEvents = new Map<string, MockWebhookEvent>();

function subDayKey(subscriptionId: string, dayNumber: number) {
  return `${subscriptionId}::${dayNumber}`;
}

export function resetOneStoryDeliveryMockStoreForTests(): void {
  deliveries.clear();
  byIdempotency.clear();
  bySubDay.clear();
  runs.length = 0;
  webhookEvents.clear();
}

export function mockListDeliveries(): MockDelivery[] {
  return [...deliveries.values()].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

export function mockGetDelivery(id: string): MockDelivery | null {
  return deliveries.get(id) ?? null;
}

export function mockGetByIdempotency(key: string): MockDelivery | null {
  const id = byIdempotency.get(key);
  return id ? deliveries.get(id) ?? null : null;
}

export function mockGetBySubDay(
  subscriptionId: string,
  dayNumber: number,
): MockDelivery | null {
  const id = bySubDay.get(subDayKey(subscriptionId, dayNumber));
  return id ? deliveries.get(id) ?? null : null;
}

export function mockUpsertDelivery(input: Omit<MockDelivery, "createdAt" | "updatedAt"> & {
  createdAt?: Date;
  updatedAt?: Date;
}): MockDelivery {
  const existing = mockGetByIdempotency(input.idempotencyKey);
  const now = new Date();
  if (existing) {
    const next = { ...existing, ...input, updatedAt: now };
    deliveries.set(existing.id, next);
    return next;
  }
  const row: MockDelivery = {
    ...input,
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
  };
  deliveries.set(row.id, row);
  byIdempotency.set(row.idempotencyKey, row.id);
  bySubDay.set(subDayKey(row.subscriptionId, row.dayNumber), row.id);
  return row;
}

export function mockUpdateDelivery(
  id: string,
  patch: Partial<MockDelivery>,
): MockDelivery | null {
  const row = deliveries.get(id);
  if (!row) return null;
  const next = { ...row, ...patch, updatedAt: new Date() };
  deliveries.set(id, next);
  return next;
}

export function mockAddSchedulerRun(run: MockSchedulerRun): void {
  runs.unshift(run);
}

export function mockListSchedulerRuns(): MockSchedulerRun[] {
  return [...runs];
}

export function mockRecordWebhookEvent(ev: MockWebhookEvent): boolean {
  if (webhookEvents.has(ev.providerEventId)) return false;
  webhookEvents.set(ev.providerEventId, ev);
  return true;
}

export function mockHasWebhookEvent(id: string): boolean {
  return webhookEvents.has(id);
}
