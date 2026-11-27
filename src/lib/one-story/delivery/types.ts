/**
 * Delivery state machine:
 *
 * QUEUED → PROCESSING (claimed with lease)
 * PROCESSING → ACCEPTED (provider accepted; cursor advances here)
 * PROCESSING → RETRYABLE_FAILURE | PERMANENT_FAILURE | AMBIGUOUS
 * ACCEPTED → DELIVERED (webhook confirmation only; no cursor change)
 * ACCEPTED → (bounce/complaint may SUPPRESS subscription; do not roll back cursor)
 * RETRYABLE_FAILURE → PROCESSING (bounded retries)
 * * → CANCELLED (unsubscribe/pause/suppression before handoff)
 *
 * Distinctions:
 * - Provider acceptance: Resend API returned a message id for this idempotency key.
 * - Confirmed delivery: webhook `email.delivered` correlated to our record.
 * - Temporary failure: rate limit / 5xx / network — retry with backoff.
 * - Permanent failure: invalid address / hard bounce / complaint — suppress.
 * - Ambiguous: timeout after send started, or lost response inside idempotency window —
 *   do not blind-resend; mark AMBIGUOUS for reconciliation/manual review.
 *
 * Exactly-once inbox delivery is NOT claimed. Exactly-once logical attempt is
 * protected by unique (subscriptionId, dayNumber) + stable idempotency key.
 */

export type DeliveryState =
  | "QUEUED"
  | "PROCESSING"
  | "ACCEPTED"
  | "DELIVERED"
  | "RETRYABLE_FAILURE"
  | "PERMANENT_FAILURE"
  | "AMBIGUOUS"
  | "CANCELLED";

export type FailureCategory =
  | "rate_limited"
  | "provider_temporary"
  | "network_timeout"
  | "invalid_credentials"
  | "invalid_address"
  | "permanent_bounce"
  | "spam_complaint"
  | "ambiguous_acceptance"
  | "content_unavailable"
  | "database"
  | "subscription_ineligible"
  | "unknown";

export type DeliveryRecord = {
  id: string;
  subscriptionId: string;
  devotionId: string;
  dayNumber: number;
  intendedEasternDate: string;
  state: DeliveryState;
  attemptCount: number;
  idempotencyKey: string;
  providerMessageId: string | null;
  claimedAt: string | null;
  leaseExpiresAt: string | null;
  providerAcceptedAt: string | null;
  deliveredAt: string | null;
  failureCategory: string | null;
  nextRetryAt: string | null;
};

export type SchedulerRunResult = {
  ok: boolean;
  simulated: boolean;
  claimed: number;
  accepted: number;
  failed: number;
  skipped: number;
  ambiguous: number;
  durationMs: number;
  errorSummary?: string;
  runId?: string;
};

export type DeliveryDashboardSnapshot = {
  activeSubscribers: number;
  pendingConfirmations: number;
  paused: number;
  suppressed: number;
  waitingForContent: number;
  eligibleNow: number;
  acceptedToday: number;
  deliveredToday: number;
  retryableFailures: number;
  permanentFailures: number;
  ambiguous: number;
  nextScheduledAt: string | null;
  lastRun: {
    startedAt: string;
    finishedAt: string | null;
    success: boolean;
    durationMs: number | null;
    accepted: number;
    failed: number;
  } | null;
  lastSuccessfulRunAt: string | null;
  backlog: number;
  positionDistribution: Array<{ dayNumber: number; count: number }>;
  recent: DeliveryRecord[];
};
