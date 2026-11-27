import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildDeliveryIdempotencyKey } from "@/lib/one-story/delivery/config";
import { runOneStoryDeliveryBatch } from "@/lib/one-story/delivery/engine";
import { resetOneStoryDeliveryMockStoreForTests, mockListDeliveries } from "@/lib/one-story/delivery/mock-store";
import { renderDevotionEmail } from "@/lib/one-story/delivery/renderer";
import {
  clearOneStoryDevotionEmailMockOutbox,
  getOneStoryDevotionEmailMockOutbox,
} from "@/lib/one-story/delivery/send-email";
import {
  easternCalendarDateKey,
  isEligibleBySchedule,
  nextEasternFiveAm,
} from "@/lib/one-story/delivery/timezone";
import {
  processOneStoryResendWebhook,
  verifyResendWebhookSignature,
} from "@/lib/one-story/delivery/webhook";
import { seedDeliveryPreviewScenario } from "@/lib/one-story/delivery/preview-seed";
import {
  mockGetSubscription,
  resetOneStorySubscriptionMockStoreForTests,
} from "@/lib/one-story/subscriptions/mock-store";
import { createHmac } from "node:crypto";

describe("ONE STORY delivery engine (mock)", () => {
  beforeEach(() => {
    resetOneStoryDeliveryMockStoreForTests();
    resetOneStorySubscriptionMockStoreForTests();
    clearOneStoryDevotionEmailMockOutbox();
    process.env.ONE_STORY_DAILY_DELIVERY_ENABLED = "1";
    process.env.ONE_STORY_DELIVERY_PERSISTENCE_MODE = "mock";
    process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE = "mock";
    process.env.ONE_STORY_EMAIL_DELIVERY_MODE = "mock";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
  });

  afterEach(() => {
    resetOneStoryDeliveryMockStoreForTests();
    resetOneStorySubscriptionMockStoreForTests();
    clearOneStoryDevotionEmailMockOutbox();
    delete process.env.ONE_STORY_DAILY_DELIVERY_ENABLED;
    delete process.env.ONE_STORY_DELIVERY_PERSISTENCE_MODE;
    delete process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE;
    delete process.env.ONE_STORY_EMAIL_DELIVERY_MODE;
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
  });

  it("sends Day 001 promptly and advances cursor only on acceptance", async () => {
    const seed = seedDeliveryPreviewScenario("day001");
    const result = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
    });
    expect(result.accepted).toBe(1);
    expect(getOneStoryDevotionEmailMockOutbox()).toHaveLength(1);
    expect(getOneStoryDevotionEmailMockOutbox()[0]?.dayNumber).toBe(1);

    const sub = mockGetSubscription(seed.subscriptionIds[0]!);
    expect(sub?.nextDayNumber).toBe(2);
    expect(sub?.lastDeliveredDay).toBe(1);
    expect(sub?.nextEligibleAt?.getTime()).toBeGreaterThan(Date.now());

    const deliveries = mockListDeliveries();
    expect(deliveries[0]?.state).toBe("ACCEPTED");
    expect(deliveries[0]?.idempotencyKey).toBe(
      buildDeliveryIdempotencyKey(seed.subscriptionIds[0]!, 1),
    );
  });

  it("prevents duplicate delivery on overlapping runs", async () => {
    const seed = seedDeliveryPreviewScenario("day001");
    const first = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
    });
    const second = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
    });
    expect(first.accepted).toBe(1);
    expect(second.accepted).toBe(0);
    expect(getOneStoryDevotionEmailMockOutbox()).toHaveLength(1);
  });

  it("enforces one devotion per Eastern calendar day", () => {
    const now = new Date();
    const blocked = isEligibleBySchedule({
      dayNumber: 2,
      now,
      lastDeliveredAt: now,
      nextEligibleAt: new Date(now.getTime() - 1000),
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe("already_sent_today_eastern");

    const next = nextEasternFiveAm(now);
    expect(easternCalendarDateKey(next)).not.toBe("");
    const okLater = isEligibleBySchedule({
      dayNumber: 2,
      now: next,
      lastDeliveredAt: now,
      nextEligibleAt: next,
    });
    // At exactly nextEligibleAt should be ok if different eastern day
    if (easternCalendarDateKey(next) !== easternCalendarDateKey(now)) {
      expect(okLater.ok).toBe(true);
    }
  });

  it("skips waiting-for-content without creating failures", async () => {
    const seed = seedDeliveryPreviewScenario("waiting");
    const result = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
    });
    expect(result.accepted).toBe(0);
    expect(result.failed).toBe(0);
    expect(mockListDeliveries()).toHaveLength(0);
    expect(mockGetSubscription(seed.subscriptionIds[0]!)?.nextDayNumber).toBe(99);
  });

  it("skips paused and unsubscribed subscriptions", async () => {
    const paused = seedDeliveryPreviewScenario("paused");
    const p = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: paused.subscriptionIds,
    });
    expect(p.accepted).toBe(0);

    const unsub = seedDeliveryPreviewScenario("unsub-during");
    const u = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: unsub.subscriptionIds,
    });
    expect(u.accepted).toBe(0);
  });

  it("marks ambiguous outcomes without advancing cursor", async () => {
    const seed = seedDeliveryPreviewScenario("ambiguous");
    const result = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
      simulateFailure: "network_timeout",
    });
    expect(result.ambiguous).toBe(1);
    expect(mockGetSubscription(seed.subscriptionIds[0]!)?.nextDayNumber).toBe(1);
    expect(mockListDeliveries()[0]?.state).toBe("AMBIGUOUS");
  });

  it("suppresses on permanent invalid address", async () => {
    const seed = seedDeliveryPreviewScenario("permanent-bounce");
    const result = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
      simulateFailure: "invalid_address",
    });
    expect(result.failed).toBe(1);
    expect(mockGetSubscription(seed.subscriptionIds[0]!)?.status).toBe("SUPPRESSED");
  });

  it("renders full devotion without journal content", () => {
    const rendered = renderDevotionEmail({
      firstName: "Ada",
      partNumber: 1,
      partTitle: "WHERE ARE YOU?",
      dayNumber: 1,
      title: "Before the Beginning",
      lyrics: "Quiet",
      thought: "Think",
      scripture: [{ reference: "Gen 1:1", text: "In the beginning", order: 1 }],
      reflection: "Reflect",
      response: "Respond",
      prayer: "Pray",
      devotionUrl: "https://onestoryjourney.com/day/001",
      myResponseUrl: "https://onestoryjourney.com/day/001#my-response",
      manageUrl: "https://onestoryjourney.com/subscribe/manage?token=x",
      unsubscribeUrl: "https://onestoryjourney.com/unsubscribe?token=y",
    });
    expect(rendered.subject).toBe("Day 001 | Before the Beginning");
    expect(rendered.previewText).toContain("Think");
    expect(rendered.html).toContain("THE LYRICS");
    expect(rendered.html).toContain("THE PRAYER");
    expect(rendered.html).toContain("MY RESPONSE");
    expect(rendered.html).toContain("Write My Response");
    expect(rendered.html).toContain("PART I");
    expect(rendered.html).not.toContain("private journal entry text");
    expect(rendered.text).toContain("Unsubscribe:");
    expect(rendered.html).toContain("Unsubscribe");
  });

  it("verifies webhook signatures and processes delivered idempotently", async () => {
    const secret = "whsec_" + Buffer.from("test-secret-bytes-here!!").toString("base64");
    const rawBody = JSON.stringify({
      type: "email.delivered",
      data: { email_id: "msg_1" },
    });
    const svixId = "msg_evt_1";
    const svixTimestamp = String(Math.floor(Date.now() / 1000));
    const secretBytes = Buffer.from(secret.slice(6), "base64");
    const toSign = `${svixId}.${svixTimestamp}.${rawBody}`;
    const sig = createHmac("sha256", secretBytes).update(toSign).digest("base64");

    expect(
      verifyResendWebhookSignature({
        rawBody,
        svixId,
        svixTimestamp,
        svixSignature: `v1,${sig}`,
        secret,
      }),
    ).toBe(true);

    expect(
      verifyResendWebhookSignature({
        rawBody,
        svixId,
        svixTimestamp,
        svixSignature: "v1,invalid",
        secret,
      }),
    ).toBe(false);

    // Seed an accepted delivery then mark delivered twice
    const seed = seedDeliveryPreviewScenario("day001");
    await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
    });
    const msgId = mockListDeliveries()[0]?.providerMessageId;
    expect(msgId).toBeTruthy();

    const first = await processOneStoryResendWebhook({
      eventId: "evt_1",
      eventType: "email.delivered",
      providerMessageId: msgId,
      forceMock: true,
    });
    const second = await processOneStoryResendWebhook({
      eventId: "evt_1",
      eventType: "email.delivered",
      providerMessageId: msgId,
      forceMock: true,
    });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.duplicate).toBe(true);
    expect(mockListDeliveries()[0]?.state).toBe("DELIVERED");
    // Cursor must not roll back
    expect(mockGetSubscription(seed.subscriptionIds[0]!)?.nextDayNumber).toBe(2);
  });

  it("fails closed when delivery flag is off", async () => {
    delete process.env.ONE_STORY_DAILY_DELIVERY_ENABLED;
    seedDeliveryPreviewScenario("day001");
    const result = await runOneStoryDeliveryBatch();
    expect(result.ok).toBe(false);
    expect(result.accepted).toBe(0);
  });
});
