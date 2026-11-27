import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formatPartRomanLabel, toRomanNumeral } from "@/lib/one-story/roman";
import {
  defaultOneStoryNavItems,
  inferOneStoryActiveNavId,
} from "@/lib/one-story/nav-items";
import {
  absoluteOneStoryCanonicalExploreUrl,
  isAllowedOneStoryStandalonePath,
  mapStandalonePathToInternal,
  mapZoamOneStoryPathToStandalone,
  oneStoryExploreHref,
} from "@/lib/one-story/site";

describe("ONE STORY Explore the Story catalog", () => {
  it("exposes dedicated explore hrefs for both surfaces", () => {
    expect(oneStoryExploreHref("standalone")).toBe("/explore");
    expect(oneStoryExploreHref("zoam")).toBe("/one-story/explore");
    expect(mapStandalonePathToInternal("/explore")).toBe("/one-story/explore");
    expect(mapZoamOneStoryPathToStandalone("/one-story/explore")).toBe("/explore");
    expect(isAllowedOneStoryStandalonePath("/explore")).toBe(true);
  });

  it("formats Roman part labels", () => {
    expect(toRomanNumeral(1)).toBe("I");
    expect(formatPartRomanLabel(1)).toBe("Part I");
    expect(formatPartRomanLabel(12)).toBe("Part XII");
  });

  it("points Explore the Story nav to the catalog, not home", () => {
    const publicNav = defaultOneStoryNavItems("standalone", "public");
    const explore = publicNav.find((i) => i.id === "explore");
    const home = publicNav.find((i) => i.id === "home");
    expect(explore?.href).toBe("/explore");
    expect(home?.href).toBe("/");
    expect(explore?.href).not.toBe(home?.href);

    const previewNav = defaultOneStoryNavItems("zoam", "preview");
    expect(previewNav.find((i) => i.id === "explore")?.href).toBe(
      "/admin/one-story/preview/explore",
    );
  });

  it("infers explore as active on catalog and part/day routes", () => {
    expect(inferOneStoryActiveNavId("/explore")).toBe("explore");
    expect(inferOneStoryActiveNavId("/one-story/explore")).toBe("explore");
    expect(inferOneStoryActiveNavId("/admin/one-story/preview/explore")).toBe("explore");
    expect(inferOneStoryActiveNavId("/parts/where-are-you")).toBe("explore");
    expect(inferOneStoryActiveNavId("/day/001")).toBe("explore");
    expect(inferOneStoryActiveNavId("/")).toBe("home");
    expect(inferOneStoryActiveNavId("/one-story")).toBe("home");
    expect(inferOneStoryActiveNavId("/one-story/about")).toBe("about");
  });

  it("does not hard-default publication shell active to home", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/one-story/one-story-publication-shell.tsx"),
      "utf8",
    );
    expect(src).not.toMatch(/active\s*=\s*[\"']home[\"']/);
  });

  it("keeps draft confidentiality in the public explore page source", () => {
    const src = readFileSync(
      join(process.cwd(), "src/app/(one-story-publication)/one-story/explore/page.tsx"),
      "utf8",
    );
    expect(src).toContain("listPublishedParts");
    expect(src).not.toContain("listPartsForAdmin");
    expect(src).not.toContain("listDevotionsForAdmin");
  });

  it("admin explore preview uses draft parts and preview part links", () => {
    const src = readFileSync(
      join(process.cwd(), "src/app/admin/one-story/preview/explore/page.tsx"),
      "utf8",
    );
    expect(src).toContain("requireAdminSession");
    expect(src).toContain("listPartsForAdmin");
    expect(src).toContain('partBase="/admin/one-story/preview/parts"');
    expect(src).toContain("OneStoryExploreCatalog");
  });

  it("builds a canonical explore URL", () => {
    expect(absoluteOneStoryCanonicalExploreUrl()).toMatch(/\/explore$/);
  });
});
