import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    $queryRaw: vi.fn(),
    oneStoryReaderAuthRateBucket: {
      deleteMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import { checkReaderAuthRateLimit, resetReaderAuthRateLimitsForTests } from "./rate-limit";

const queryRaw = vi.mocked(prisma.$queryRaw);

describe("ONE STORY reader auth durable rate limit (memory test mode)", () => {
  afterEach(() => {
    resetReaderAuthRateLimitsForTests();
    vi.unstubAllEnvs();
    queryRaw.mockReset();
  });

  it("rejects in-memory rate limiting when VERCEL_ENV=production (fail closed)", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("ONE_STORY_READER_AUTH_RATE_LIMIT_MODE", "memory");
    // Production must use durable path; simulate DB unavailable → fail closed.
    queryRaw.mockRejectedValueOnce(new Error("db unavailable"));
    const result = await checkReaderAuthRateLimit({
      key: "prod-memory-forbidden",
      limit: 10,
      windowMs: 60_000,
      nowMs: Date.now(),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("unavailable");
    }
    expect(queryRaw).toHaveBeenCalled();
  });

  it("allows traffic under the limit", async () => {
    const now = 1_000_000;
    expect(
      await checkReaderAuthRateLimit({ key: "k", limit: 3, windowMs: 60_000, nowMs: now }),
    ).toEqual({ ok: true });
    expect(
      await checkReaderAuthRateLimit({
        key: "k",
        limit: 3,
        windowMs: 60_000,
        nowMs: now + 1,
      }),
    ).toEqual({ ok: true });
  });

  it("blocks once the limit is reached (atomic bucket)", async () => {
    const now = 2_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(
        await checkReaderAuthRateLimit({
          key: "email",
          limit: 5,
          windowMs: 15_000,
          nowMs: now,
        }),
      ).toEqual({ ok: true });
    }
    const blocked = await checkReaderAuthRateLimit({
      key: "email",
      limit: 5,
      windowMs: 15_000,
      nowMs: now + 10,
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.retryAfterSec).toBeGreaterThan(0);
      expect(blocked.reason).toBe("limited");
    }
  });

  it("separates request and verify namespaces", async () => {
    const now = 3_000_000;
    expect(
      await checkReaderAuthRateLimit({
        key: "request:email:a@b.co",
        limit: 1,
        windowMs: 1000,
        nowMs: now,
      }),
    ).toEqual({ ok: true });
    expect(
      await checkReaderAuthRateLimit({
        key: "verify:ip:abc",
        limit: 1,
        windowMs: 1000,
        nowMs: now,
      }),
    ).toEqual({ ok: true });
    expect(
      await checkReaderAuthRateLimit({
        key: "request:email:a@b.co",
        limit: 1,
        windowMs: 1000,
        nowMs: now + 1,
      }),
    ).toMatchObject({ ok: false });
  });

  it("handles concurrent increments without under-counting", async () => {
    const now = 4_000_000;
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        checkReaderAuthRateLimit({
          key: "concurrent",
          limit: 5,
          windowMs: 10_000,
          nowMs: now,
        }),
      ),
    );
    const allowed = results.filter((r) => r.ok).length;
    const blocked = results.filter((r) => !r.ok).length;
    expect(allowed).toBe(5);
    expect(blocked).toBe(3);
  });
});
