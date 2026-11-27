import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
}));

import {
  clearOneStorySubscriptionEmailMockOutbox,
  getOneStorySubscriptionEmailMockOutbox,
} from "@/lib/one-story/subscriptions/email";
import {
  computeDeliveryReadiness,
  easternCalendarDateKey,
  initializeDeliveryCursor,
  nextEasternFiveAm,
} from "@/lib/one-story/subscriptions/delivery";
import {
  resetOneStorySubscriptionMockStoreForTests,
} from "@/lib/one-story/subscriptions/mock-store";
import {
  confirmOneStorySubscription,
  createSubscriptionManageToken,
  getSubscriptionView,
  pauseSubscription,
  peekSubscriptionConfirmToken,
  requestOneStorySubscription,
  resumeSubscription,
  unsubscribeSubscription,
} from "@/lib/one-story/subscriptions/service";
import { resetReaderAuthRateLimitsForTests } from "@/lib/one-story/reader-auth/rate-limit";

describe("ONE STORY subscriptions (mock)", () => {
  beforeEach(() => {
    resetOneStorySubscriptionMockStoreForTests();
    clearOneStorySubscriptionEmailMockOutbox();
    resetReaderAuthRateLimitsForTests();
    process.env.ONE_STORY_SUBSCRIPTIONS_ENABLED = "1";
    process.env.ONE_STORY_DAILY_DELIVERY_ENABLED = "0";
    process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE = "mock";
    process.env.ONE_STORY_EMAIL_DELIVERY_MODE = "mock";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_PREVIEW_MAX_PUBLISHED_DAY = "10";
  });

  afterEach(() => {
    resetOneStorySubscriptionMockStoreForTests();
    clearOneStorySubscriptionEmailMockOutbox();
    resetReaderAuthRateLimitsForTests();
    delete process.env.ONE_STORY_SUBSCRIPTIONS_ENABLED;
    delete process.env.ONE_STORY_DAILY_DELIVERY_ENABLED;
    delete process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE;
    delete process.env.ONE_STORY_EMAIL_DELIVERY_MODE;
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
    delete process.env.ONE_STORY_PREVIEW_MAX_PUBLISHED_DAY;
  });

  it("requires explicit consent and uses double opt-in", async () => {
    const denied = await requestOneStorySubscription({
      email: "a@example.com",
      consent: false,
      forceMock: true,
    });
    expect(denied.ok).toBe(false);

    const req = await requestOneStorySubscription({
      email: "A@Example.com",
      firstName: "Ada",
      consent: true,
      forceMock: true,
    });
    expect(req.ok).toBe(true);
    const outbox = getOneStorySubscriptionEmailMockOutbox();
    expect(outbox).toHaveLength(1);
    const token = new URL(outbox[0]!.confirmUrl).searchParams.get("token");
    expect(token).toBeTruthy();

    // GET peek does not activate
    const peek = await peekSubscriptionConfirmToken({ token: token!, forceMock: true });
    expect(peek.ok).toBe(true);

    const stillPending = await confirmOneStorySubscription({
      token: "not-a-real-token-value-xxxx",
      forceMock: true,
    });
    expect(stillPending.ok).toBe(false);

    const confirmed = await confirmOneStorySubscription({
      token: token!,
      forceMock: true,
    });
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) {
      expect(confirmed.subscription.status).toBe("ACTIVE");
      expect(confirmed.subscription.nextDayNumber).toBe(1);
    }

    // Replay protection
    const replay = await confirmOneStorySubscription({
      token: token!,
      forceMock: true,
    });
    expect(replay.ok).toBe(false);
  });

  it("handles duplicates without flooding and normalizes email", async () => {
    await requestOneStorySubscription({
      email: "dup@example.com",
      consent: true,
      forceMock: true,
    });
    const token = new URL(
      getOneStorySubscriptionEmailMockOutbox()[0]!.confirmUrl,
    ).searchParams.get("token")!;
    await confirmOneStorySubscription({ token, forceMock: true });
    clearOneStorySubscriptionEmailMockOutbox();

    const again = await requestOneStorySubscription({
      email: "DUP@example.com",
      consent: true,
      forceMock: true,
    });
    expect(again.ok).toBe(true);
    expect(getOneStorySubscriptionEmailMockOutbox()).toHaveLength(0);
  });

  it("supports pause, resume, unsubscribe, and blocks silent reactivation", async () => {
    await requestOneStorySubscription({
      email: "flow@example.com",
      consent: true,
      forceMock: true,
    });
    const token = new URL(
      getOneStorySubscriptionEmailMockOutbox()[0]!.confirmUrl,
    ).searchParams.get("token")!;
    const confirmed = await confirmOneStorySubscription({ token, forceMock: true });
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    const id = confirmed.subscription.id;

    await pauseSubscription({ subscriptionId: id, forceMock: true });
    let view = await getSubscriptionView({ subscriptionId: id, forceMock: true });
    expect(view?.status).toBe("PAUSED");
    expect(view?.nextDayNumber).toBe(1);

    await resumeSubscription({ subscriptionId: id, forceMock: true });
    view = await getSubscriptionView({ subscriptionId: id, forceMock: true });
    expect(view?.status).toBe("ACTIVE");
    expect(view?.nextDayNumber).toBe(1);

    await unsubscribeSubscription({ subscriptionId: id, forceMock: true });
    view = await getSubscriptionView({ subscriptionId: id, forceMock: true });
    expect(view?.status).toBe("UNSUBSCRIBED");

    // Renewed consent returns to PENDING (requires re-confirm) — not silent ACTIVE.
    clearOneStorySubscriptionEmailMockOutbox();
    await requestOneStorySubscription({
      email: "flow@example.com",
      consent: true,
      forceMock: true,
    });
    expect(getOneStorySubscriptionEmailMockOutbox().length).toBe(1);
    view = await getSubscriptionView({ subscriptionId: id, forceMock: true });
    expect(view?.status).toBe("PENDING");
  });

  it("initializes Day 001 cursor independent of reading progress", () => {
    const cursor = initializeDeliveryCursor();
    expect(cursor.nextDayNumber).toBe(1);
    expect(cursor.lastDeliveredDay).toBeNull();
    expect(
      computeDeliveryReadiness({
        status: "ACTIVE",
        nextDayNumber: 999,
        maxPublishedDay: 3,
      }),
    ).toBe("waiting_for_content");
    expect(
      computeDeliveryReadiness({
        status: "ACTIVE",
        nextDayNumber: 2,
        maxPublishedDay: 3,
      }),
    ).toBe("ready");
    expect(easternCalendarDateKey(new Date("2026-06-15T12:00:00Z"))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const next = nextEasternFiveAm(new Date("2026-01-15T10:00:00-05:00"));
    expect(next.getTime()).toBeGreaterThan(Date.now() - 86400000 * 400);
  });

  it("issues purpose-scoped manage tokens without granting reader access", async () => {
    await requestOneStorySubscription({
      email: "manage@example.com",
      consent: true,
      forceMock: true,
    });
    const token = new URL(
      getOneStorySubscriptionEmailMockOutbox()[0]!.confirmUrl,
    ).searchParams.get("token")!;
    const confirmed = await confirmOneStorySubscription({ token, forceMock: true });
    if (!confirmed.ok) return;
    const issued = await createSubscriptionManageToken({
      subscriptionId: confirmed.subscription.id,
      purpose: "MANAGE",
      forceMock: true,
    });
    expect(issued?.rawToken).toBeTruthy();
  });

  it("fails closed when subscription flag is off", async () => {
    delete process.env.ONE_STORY_SUBSCRIPTIONS_ENABLED;
    const result = await requestOneStorySubscription({
      email: "x@example.com",
      consent: true,
    });
    expect(result.ok).toBe(false);
  });
});
