import { afterEach, describe, expect, it } from "vitest";
import { getTrustedReaderAuthOrigins, isTrustedReaderAuthRequest } from "./origin";

describe("ONE STORY reader auth origin / CSRF checks", () => {
  afterEach(() => {
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXTAUTH_URL;
  });

  it("includes configured ONE STORY and ZOAM origins", () => {
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.NEXT_PUBLIC_SITE_URL = "https://www.ziegsonamission.com";
    const origins = getTrustedReaderAuthOrigins();
    expect(origins).toContain("https://onestoryjourney.com");
    expect(origins).toContain("https://www.ziegsonamission.com");
  });

  it("accepts trusted Origin and rejects foreign Origin", () => {
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.NEXT_PUBLIC_SITE_URL = "https://www.ziegsonamission.com";

    const good = new Request("https://onestoryjourney.com/api/one-story/auth/request", {
      method: "POST",
      headers: { origin: "https://onestoryjourney.com" },
    });
    expect(isTrustedReaderAuthRequest(good)).toBe(true);

    const bad = new Request("https://onestoryjourney.com/api/one-story/auth/request", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(isTrustedReaderAuthRequest(bad)).toBe(false);
  });
});
