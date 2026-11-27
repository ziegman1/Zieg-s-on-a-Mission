import { afterEach, describe, expect, it } from "vitest";
import {
  absoluteOneStoryCanonicalDayUrl,
  absoluteOneStoryCanonicalHomeUrl,
  buildOneStoryWwwToApexRedirectUrl,
  getTrustedOneStoryHosts,
  isAllowedOneStoryStandalonePath,
  isTrustedOneStoryHost,
  mapStandalonePathToInternal,
  mapZoamOneStoryPathToStandalone,
  oneStoryCanonicalRedirectsEnabled,
  oneStoryDayHref,
  oneStoryHomePath,
} from "./site";

describe("one-story site origin helpers", () => {
  afterEach(() => {
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
    delete process.env.ONE_STORY_PUBLIC_HOSTS;
    delete process.env.ONE_STORY_CANONICAL_REDIRECTS;
    delete process.env.ONE_STORY_CANONICAL_METADATA;
  });

  it("builds zoam and standalone path shapes", () => {
    expect(oneStoryHomePath("zoam")).toBe("/one-story");
    expect(oneStoryHomePath("standalone")).toBe("/");
    expect(oneStoryDayHref(1, "zoam")).toBe("/one-story/day/001");
    expect(oneStoryDayHref(1, "standalone")).toBe("/day/001");
  });

  it("maps standalone short paths to internal routes", () => {
    expect(mapStandalonePathToInternal("/")).toBe("/one-story");
    expect(mapStandalonePathToInternal("/day/001")).toBe("/one-story/day/001");
    expect(mapStandalonePathToInternal("/parts/beginnings")).toBe(
      "/one-story/parts/beginnings",
    );
    expect(mapStandalonePathToInternal("/about")).toBe("/one-story/about");
    expect(mapStandalonePathToInternal("/shop")).toBeNull();
  });

  it("maps zoam paths to standalone for redirects", () => {
    expect(mapZoamOneStoryPathToStandalone("/one-story")).toBe("/");
    expect(mapZoamOneStoryPathToStandalone("/one-story/day/001")).toBe("/day/001");
  });

  it("isolates disallowed standalone paths", () => {
    expect(isAllowedOneStoryStandalonePath("/")).toBe(true);
    expect(isAllowedOneStoryStandalonePath("/day/001")).toBe(true);
    expect(isAllowedOneStoryStandalonePath("/api/one-story/pdf/x")).toBe(true);
    expect(isAllowedOneStoryStandalonePath("/admin")).toBe(false);
    expect(isAllowedOneStoryStandalonePath("/community")).toBe(false);
    expect(isAllowedOneStoryStandalonePath("/cart")).toBe(false);
    expect(isAllowedOneStoryStandalonePath("/api/admin/shipping")).toBe(false);
  });

  it("trusts only configured hosts", () => {
    expect(isTrustedOneStoryHost("evil.example")).toBe(false);
    process.env.ONE_STORY_PUBLIC_HOSTS = "one-story.localhost,stories.example.org";
    expect(getTrustedOneStoryHosts()).toEqual(
      expect.arrayContaining(["one-story.localhost", "stories.example.org"]),
    );
    expect(isTrustedOneStoryHost("one-story.localhost:3000")).toBe(true);
    expect(isTrustedOneStoryHost("stories.example.org")).toBe(true);
    expect(isTrustedOneStoryHost("ziegsonamission.com")).toBe(false);
  });

  it("keeps ZOAM canonicals until metadata or redirects are enabled", () => {
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    expect(oneStoryCanonicalRedirectsEnabled()).toBe(false);
    expect(absoluteOneStoryCanonicalHomeUrl()).toContain("/one-story");
    expect(absoluteOneStoryCanonicalHomeUrl()).not.toBe("https://onestoryjourney.com/");

    process.env.ONE_STORY_CANONICAL_METADATA = "1";
    expect(absoluteOneStoryCanonicalHomeUrl()).toBe("https://onestoryjourney.com/");
    expect(absoluteOneStoryCanonicalDayUrl(3)).toBe(
      "https://onestoryjourney.com/day/003",
    );

    delete process.env.ONE_STORY_CANONICAL_METADATA;
    process.env.ONE_STORY_CANONICAL_REDIRECTS = "1";
    expect(oneStoryCanonicalRedirectsEnabled()).toBe(true);
    expect(absoluteOneStoryCanonicalHomeUrl()).toBe("https://onestoryjourney.com/");
  });

  it("redirects ONE STORY www to apex when origin is non-www", () => {
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    const from = new URL("https://www.onestoryjourney.com/day/001?x=1");
    const redirect = buildOneStoryWwwToApexRedirectUrl(from, "www.onestoryjourney.com");
    expect(redirect?.toString()).toBe("https://onestoryjourney.com/day/001?x=1");
    expect(
      buildOneStoryWwwToApexRedirectUrl(from, "onestoryjourney.com"),
    ).toBeNull();
  });
});
