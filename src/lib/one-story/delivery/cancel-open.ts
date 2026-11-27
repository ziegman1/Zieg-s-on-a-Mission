/**
 * Cancel non-terminal devotion ledger rows when a subscription becomes
 * ineligible (pause / unsubscribe / suppress). Does not roll back cursor.
 */

import "server-only";

import { prisma } from "@/lib/db";
import { getOneStoryDeliveryPersistenceMode } from "@/lib/one-story/delivery/config";
import {
  mockListDeliveries,
  mockUpdateDelivery,
} from "@/lib/one-story/delivery/mock-store";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";

const OPEN_STATES = [
  "QUEUED",
  "PROCESSING",
  "RETRYABLE_FAILURE",
  "AMBIGUOUS",
] as const;

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryDeliveryPersistenceMode(),
  );
}

export async function cancelOpenDeliveriesForSubscription(input: {
  subscriptionId: string;
  forceMock?: boolean;
}): Promise<number> {
  if (useMock(input.forceMock)) {
    let count = 0;
    for (const row of mockListDeliveries()) {
      if (
        row.subscriptionId === input.subscriptionId &&
        (OPEN_STATES as readonly string[]).includes(row.state)
      ) {
        mockUpdateDelivery(row.id, {
          state: "CANCELLED",
          leaseExpiresAt: null,
          nextRetryAt: null,
        });
        count += 1;
      }
    }
    return count;
  }

  const result = await prisma.oneStoryDevotionalDelivery.updateMany({
    where: {
      subscriptionId: input.subscriptionId,
      state: { in: [...OPEN_STATES] },
    },
    data: {
      state: "CANCELLED",
      leaseExpiresAt: null,
      nextRetryAt: null,
    },
  });
  return result.count;
}
