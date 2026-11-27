import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/one-story/reader-auth/challenges", () => ({
  createReaderAuthChallenge: vi.fn(),
  consumeReaderAuthChallenge: vi.fn(),
  upsertReaderFromVerifiedEmail: vi.fn(),
  cleanupExpiredReaderAuthArtifacts: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/one-story/reader-auth/email", () => ({
  sendOneStoryReaderMagicLinkEmail: vi.fn(),
}));
vi.mock("@/lib/one-story/reader-auth/session", async () => {
  const actual = await vi.importActual<typeof import("./session")>("./session");
  return {
    ...actual,
    createAndSetOneStoryReaderSession: vi.fn(),
    signOutOneStoryReaderSession: vi.fn(),
  };
});

import {
  createReaderAuthChallenge,
  consumeReaderAuthChallenge,
  upsertReaderFromVerifiedEmail,
} from "@/lib/one-story/reader-auth/challenges";
import { sendOneStoryReaderMagicLinkEmail } from "@/lib/one-story/reader-auth/email";
import { createAndSetOneStoryReaderSession } from "@/lib/one-story/reader-auth/session";
import { resetReaderAuthRateLimitsForTests } from "@/lib/one-story/reader-auth/rate-limit";
import {
  confirmOneStoryReaderMagicLink,
  requestOneStoryReaderMagicLink,
} from "@/lib/one-story/reader-auth/service";
import { assertReaderIdentityIsolatedFromZoamUser } from "@/lib/one-story/reader-auth/collision";

const createChallenge = vi.mocked(createReaderAuthChallenge);
const consumeChallenge = vi.mocked(consumeReaderAuthChallenge);
const upsertReader = vi.mocked(upsertReaderFromVerifiedEmail);
const sendMagic = vi.mocked(sendOneStoryReaderMagicLinkEmail);
const setSession = vi.mocked(createAndSetOneStoryReaderSession);

const STRONG = "one-story-reader-secret-for-tests-4b1!!";

describe("ONE STORY reader auth service", () => {
  beforeEach(() => {
    resetReaderAuthRateLimitsForTests();
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VERCEL_ENV", "");
    process.env.ONE_STORY_READER_AUTH_ENABLED = "1";
    process.env.ONE_STORY_READER_AUTH_RATE_LIMIT_MODE = "memory";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_READER_AUTH_SECRET = STRONG;
    createChallenge.mockResolvedValue({
      rawToken: "raw-token-value",
      expiresAt: new Date(Date.now() + 20 * 60_000),
    });
    sendMagic.mockResolvedValue({ ok: true, mocked: true });
    setSession.mockResolvedValue(true);
  });

  afterEach(() => {
    resetReaderAuthRateLimitsForTests();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    delete process.env.ONE_STORY_READER_AUTH_ENABLED;
    delete process.env.ONE_STORY_READER_AUTH_RATE_LIMIT_MODE;
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
    delete process.env.ONE_STORY_READER_AUTH_SECRET;
  });

  it("allows the same email as a ZOAM account (isolated identities)", async () => {
    expect(assertReaderIdentityIsolatedFromZoamUser().allowsSameEmail).toBe(true);
    const result = await requestOneStoryReaderMagicLink({
      email: "admin@example.com",
      requestIp: "203.0.113.8",
    });
    expect(result.ok).toBe(true);
    expect(createChallenge).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "admin@example.com",
      }),
    );
    expect(createChallenge.mock.calls[0]?.[0]).not.toHaveProperty("blockedReason");
    expect(sendMagic).toHaveBeenCalled();
  });

  it("returns a generic success message for valid emails", async () => {
    const result = await requestOneStoryReaderMagicLink({
      email: "Reader@Example.com",
      requestIp: "203.0.113.8",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.message).toMatch(/sign-in link/i);
    }
    expect(sendMagic).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "reader@example.com",
        verifyUrl: expect.stringContaining(
          "https://onestoryjourney.com/sign-in/verify?token=",
        ),
      }),
    );
  });

  it("builds verify URLs from the trusted public origin only", async () => {
    await requestOneStoryReaderMagicLink({ email: "ok@example.com" });
    const url = sendMagic.mock.calls[0]?.[0]?.verifyUrl ?? "";
    expect(url.startsWith("https://onestoryjourney.com/")).toBe(true);
    expect(url).not.toMatch(/localhost|127\.0\.0\.1|evil\.com/i);
  });

  it("consumes a challenge once and creates a revocable reader session", async () => {
    consumeChallenge.mockResolvedValue({
      ok: true,
      emailNormalized: "reader@example.com",
    });
    upsertReader.mockResolvedValue({
      id: "reader_1",
      email: "reader@example.com",
      emailNormalized: "reader@example.com",
      name: null,
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const first = await confirmOneStoryReaderMagicLink({ token: "raw-token-value" });
    expect(first).toEqual({ ok: true });
    expect(setSession).toHaveBeenCalledWith(
      expect.objectContaining({
        readerId: "reader_1",
        email: "reader@example.com",
      }),
    );

    consumeChallenge.mockResolvedValue({ ok: false, reason: "consumed" });
    const replay = await confirmOneStoryReaderMagicLink({ token: "raw-token-value" });
    expect(replay.ok).toBe(false);
  });

  it("rejects verify when dedicated secret is missing", async () => {
    delete process.env.ONE_STORY_READER_AUTH_SECRET;
    process.env.AUTH_SECRET = "zoam-secret-long-enough-for-authjs!!";
    const result = await confirmOneStoryReaderMagicLink({ token: "x" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(503);
  });

  it("rejects verify when auth is disabled", async () => {
    process.env.ONE_STORY_READER_AUTH_ENABLED = "0";
    const result = await confirmOneStoryReaderMagicLink({ token: "x" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(503);
  });
});
