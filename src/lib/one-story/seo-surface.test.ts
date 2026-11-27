import { afterEach, describe, expect, it } from "vitest";
import { buildRobotsPlan, resolveSeoSurfaceFromHost } from "./seo-surface";

describe("seo-surface", () => {
  afterEach(() => {
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
    delete process.env.ONE_STORY_PUBLIC_HOSTS;
    delete process.env.ONE_STORY_CANONICAL_METADATA;
    delete process.env.ONE_STORY_CANONICAL_REDIRECTS;
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  it("classifies trusted ONE STORY hosts", () => {
    process.env.ONE_STORY_PUBLIC_HOSTS = "onestoryjourney.com,www.onestoryjourney.com";
    expect(resolveSeoSurfaceFromHost("onestoryjourney.com")).toBe("one-story");
    expect(resolveSeoSurfaceFromHost("www.ziegsonamission.com")).toBe("zoam");
  });

  it("builds publication-only robots for the ONE STORY host", () => {
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_PUBLIC_HOSTS = "onestoryjourney.com";
    process.env.ONE_STORY_CANONICAL_METADATA = "1";
    const plan = buildRobotsPlan("one-story");
    expect(plan.host).toBe("onestoryjourney.com");
    expect(plan.sitemap).toBe("https://onestoryjourney.com/sitemap.xml");
    expect(plan.disallow).toEqual(
      expect.arrayContaining(["/admin/", "/api/", "/merch", "/one-story"]),
    );
  });

  it("keeps ZOAM robots host/sitemap on the storefront surface", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://ziegsonamission.com";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_CANONICAL_METADATA = "1";
    const plan = buildRobotsPlan("zoam");
    expect(plan.host).toBe("ziegsonamission.com");
    expect(plan.sitemap).toBe("https://ziegsonamission.com/sitemap.xml");
    expect(plan.disallow).toEqual(
      expect.arrayContaining(["/one-story/", "/one-story"]),
    );
  });
});
