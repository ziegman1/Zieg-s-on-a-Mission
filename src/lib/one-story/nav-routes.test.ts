import { describe, expect, it } from "vitest";
import {
  ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES,
  buildOneStoryDayHref,
  buildOneStoryPartHref,
  oneStoryNavRoutesForSurface,
} from "./nav-routes";

describe("one-story nav routes", () => {
  it("builds serializable day and part URLs for zoam, standalone, and admin preview", () => {
    expect(buildOneStoryDayHref(oneStoryNavRoutesForSurface("zoam").dayBase, 1)).toBe(
      "/one-story/day/001",
    );
    expect(buildOneStoryDayHref(oneStoryNavRoutesForSurface("standalone").dayBase, 42)).toBe(
      "/day/042",
    );
    expect(
      buildOneStoryDayHref(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.dayBase, 2),
    ).toBe("/admin/one-story/preview/day/002");
    expect(
      buildOneStoryPartHref(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.partBase, "before-the-beginning"),
    ).toBe("/admin/one-story/preview/parts/before-the-beginning");
  });

  it("keeps admin preview routes off the public draft paths", () => {
    expect(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.dayBase).toMatch(/^\/admin\//);
    expect(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.partBase).toMatch(/^\/admin\//);
    expect(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.explore).toMatch(/^\/admin\//);
    expect(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.home).toMatch(/^\/admin\//);
    expect(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.engaging).toMatch(/^\/admin\//);
  });

  it("exposes engaging guide routes on each surface", () => {
    expect(oneStoryNavRoutesForSurface("zoam").engaging).toBe(
      "/one-story/engaging-with-the-story",
    );
    expect(oneStoryNavRoutesForSurface("standalone").engaging).toBe(
      "/engaging-with-the-story",
    );
  });
});
