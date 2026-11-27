export type SubscriptionStatus =
  | "PENDING"
  | "ACTIVE"
  | "PAUSED"
  | "UNSUBSCRIBED"
  | "SUPPRESSED";

/**
 * Delivery readiness is separate from consent status.
 * WAITING_FOR_CONTENT means the cursor is past the last published day —
 * consent remains ACTIVE/PAUSED; delivery simply waits.
 */
export type DeliveryReadiness = "ready" | "waiting_for_content" | "not_deliverable";

export type SubscriptionPublicView = {
  id: string;
  email: string;
  firstName: string | null;
  status: SubscriptionStatus;
  confirmedAt: string | null;
  nextDayNumber: number;
  lastDeliveredDay: number | null;
  lastDeliveredAt: string | null;
  deliveryReadiness: DeliveryReadiness;
  pausedAt: string | null;
  unsubscribedAt: string | null;
};

export type SubscriptionAdminRow = SubscriptionPublicView & {
  consentAt: string | null;
  consentSource: string | null;
  consentVersion: string | null;
  createdAt: string;
  updatedAt: string;
  suppressedAt: string | null;
  suppressReason: string | null;
};

/**
 * State transitions (consent):
 * - (new) → PENDING (explicit consent + request)
 * - PENDING → ACTIVE (double opt-in confirm) — initializes Day 001 cursor
 * - ACTIVE → PAUSED → ACTIVE (resume keeps cursor)
 * - ACTIVE|PAUSED|PENDING → UNSUBSCRIBED
 * - * → SUPPRESSED (bounce/complaint/admin; not silent reactivation)
 * - UNSUBSCRIBED|SUPPRESSED → PENDING (explicit renewed consent + re-confirm)
 *
 * Delivery readiness WAITING_FOR_CONTENT is computed, not a consent status.
 */
