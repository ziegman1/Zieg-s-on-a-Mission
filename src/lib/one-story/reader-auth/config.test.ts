import { afterEach, describe, expect, it } from "vitest";
import {
  getOneStoryReaderAuthConfigError,
  getOneStoryReaderAuthSecret,
  isOneStoryReaderAuthEnabled,
  isValidReaderEmail,
  normalizeReaderEmail,
  ONE_STORY_READER_AUTH_SECRET_MIN_LENGTH,
  ONE_STORY_READER_SESSION_MAX_AGE_SECONDS,
} from "./config";

const STRONG = "a".repeat(ONE_STORY_READER_AUTH_SECRET_MIN_LENGTH);

describe("ONE STORY reader auth config", () => {
  afterEach(() => {
    delete process.env.ONE_STORY_READER_AUTH_ENABLED;
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
    delete process.env.ONE_STORY_READER_AUTH_SECRET;
    delete process.env.AUTH_SECRET;
    delete process.env.NEXTAUTH_SECRET;
  });

  it("stays disabled unless explicitly enabled", () => {
    expect(isOneStoryReaderAuthEnabled()).toBe(false);
    process.env.ONE_STORY_READER_AUTH_ENABLED = "0";
    expect(isOneStoryReaderAuthEnabled()).toBe(false);
    process.env.ONE_STORY_READER_AUTH_ENABLED = "1";
    expect(isOneStoryReaderAuthEnabled()).toBe(true);
  });

  it("fails closed when dedicated secret is missing (no AUTH_SECRET fallback)", () => {
    process.env.ONE_STORY_READER_AUTH_ENABLED = "1";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.AUTH_SECRET = "zoam-shared-secret-that-is-long-enough-32";
    expect(getOneStoryReaderAuthSecret()).toBeNull();
    expect(getOneStoryReaderAuthConfigError()).toMatch(/ONE_STORY_READER_AUTH_SECRET/);
  });

  it("rejects weak or reused secrets", () => {
    process.env.ONE_STORY_READER_AUTH_ENABLED = "1";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_READER_AUTH_SECRET = "short";
    expect(getOneStoryReaderAuthSecret()).toBeNull();

    process.env.AUTH_SECRET = STRONG;
    process.env.ONE_STORY_READER_AUTH_SECRET = STRONG;
    expect(getOneStoryReaderAuthSecret()).toBeNull();
    expect(getOneStoryReaderAuthConfigError()).toMatch(/must not equal/i);
  });

  it("accepts a dedicated strong secret", () => {
    process.env.ONE_STORY_READER_AUTH_ENABLED = "1";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_READER_AUTH_SECRET = `${STRONG}-reader-only`;
    process.env.AUTH_SECRET = STRONG;
    expect(getOneStoryReaderAuthSecret()).toBe(`${STRONG}-reader-only`);
    expect(getOneStoryReaderAuthConfigError()).toBeNull();
  });

  it("documents a 14-day absolute session lifetime", () => {
    expect(ONE_STORY_READER_SESSION_MAX_AGE_SECONDS).toBe(60 * 60 * 24 * 14);
  });

  it("normalizes and validates emails", () => {
    expect(normalizeReaderEmail("  Pat@Example.COM ")).toBe("pat@example.com");
    expect(isValidReaderEmail("pat@example.com")).toBe(true);
    expect(isValidReaderEmail("not-an-email")).toBe(false);
  });
});
