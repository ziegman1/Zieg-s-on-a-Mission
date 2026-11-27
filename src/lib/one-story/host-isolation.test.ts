import { describe, expect, it } from "vitest";
import { isAllowedOneStoryStandalonePath } from "./site";

describe("ONE STORY host isolation allowlist (deny-by-default)", () => {
  const blocked = [
    "/admin",
    "/admin/login",
    "/admin/one-story",
    "/api/admin/shipping",
    "/api/admin/one-story/upload-cover",
    "/api/checkout",
    "/api/sync-printify",
    "/api/auth/signin",
    "/community",
    "/community/login",
    "/cart",
    "/checkout",
    "/shop",
    "/merch",
    "/product/shirt",
    "/give",
    "/partner",
    "/recruits",
    "/api/cron/mission-hub-weekly-digest",
    "/Admin",
    "/ADMIN/one-story",
    "/one-story/../admin",
    "/api/admin/../one-story/pdf/x",
    "/%2e%2e/admin",
    "/one-story/%2e%2e/admin",
    "/one-story/extra/nested",
    "/day/001/extra",
  ];

  const allowed = [
    "/",
    "/day/001",
    "/parts/beginnings",
    "/about",
    "/privacy",
    "/subscribe",
    "/sign-in",
    "/journey",
    "/one-story",
    "/one-story/day/001",
    "/api/one-story/pdf/abc",
    "/api/one-story/media/cover/abc",
    "/_next/static/chunks/app.js",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
  ];

  it("denies privileged and unrelated ZOAM paths", () => {
    for (const path of blocked) {
      expect(isAllowedOneStoryStandalonePath(path), path).toBe(false);
    }
  });

  it("allows only publication surface paths", () => {
    for (const path of allowed) {
      expect(isAllowedOneStoryStandalonePath(path), path).toBe(true);
    }
  });
});
