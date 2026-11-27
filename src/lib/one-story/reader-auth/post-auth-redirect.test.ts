import { afterEach, describe, expect, it, vi } from "vitest";
import {
  defaultOneStoryPostAuthHref,
  resolveOneStoryPostAuthHref,
  sanitizeOneStoryInternalNextPath,
} from "./post-auth-redirect";

afterEach(() => {
  vi.unstubAllEnvs();
  delete process.env.ONE_STORY_OWNER_TESTING_ENABLED;
  delete process.env.ONE_STORY_JOURNEY_ENABLED;
});

describe("sanitizeOneStoryInternalNextPath", () => {
  it("rejects open redirects", () => {
    expect(sanitizeOneStoryInternalNextPath("https://evil.example/", "zoam")).toBeNull();
    expect(sanitizeOneStoryInternalNextPath("//evil.example/", "zoam")).toBeNull();
    expect(sanitizeOneStoryInternalNextPath("/\\evil", "zoam")).toBeNull();
    expect(sanitizeOneStoryInternalNextPath("/one-story@evil", "zoam")).toBeNull();
  });

  it("accepts same-prefix relative paths on zoam", () => {
    expect(sanitizeOneStoryInternalNextPath("/one-story/owner-testing", "zoam")).toBe(
      "/one-story/owner-testing",
    );
    expect(sanitizeOneStoryInternalNextPath("/one-story/account?x=1", "zoam")).toBe(
      "/one-story/account",
    );
    expect(sanitizeOneStoryInternalNextPath("/admin", "zoam")).toBeNull();
  });

  it("accepts standalone root-relative paths", () => {
    expect(sanitizeOneStoryInternalNextPath("/owner-testing", "standalone")).toBe(
      "/owner-testing",
    );
    expect(sanitizeOneStoryInternalNextPath("/api/secret", "standalone")).toBeNull();
  });
});

describe("defaultOneStoryPostAuthHref", () => {
  it("prefers owner-testing hub when owner testing is enabled", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_JOURNEY_ENABLED = "1";
    expect(defaultOneStoryPostAuthHref("zoam")).toBe("/one-story/owner-testing");
    expect(defaultOneStoryPostAuthHref("standalone")).toBe("/owner-testing");
  });

  it("uses journey when enabled and owner testing is off", () => {
    process.env.ONE_STORY_JOURNEY_ENABLED = "1";
    expect(defaultOneStoryPostAuthHref("zoam")).toBe("/one-story/journey");
  });

  it("falls back to account when journey and owner testing are off", () => {
    expect(defaultOneStoryPostAuthHref("zoam")).toBe("/one-story/account");
  });
});

describe("resolveOneStoryPostAuthHref", () => {
  it("honors a sanitized next param over the default", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    expect(resolveOneStoryPostAuthHref("zoam", "/one-story/account")).toBe(
      "/one-story/account",
    );
    expect(resolveOneStoryPostAuthHref("zoam", "https://evil.test")).toBe(
      "/one-story/owner-testing",
    );
  });
});
