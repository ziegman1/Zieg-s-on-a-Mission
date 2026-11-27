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
    "/api/cron/one-story-daily-delivery",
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
    "/explore",
    "/day/001",
    "/parts/beginnings",
    "/about",
    "/engaging-with-the-story",
    "/privacy",
    "/subscribe",
    "/subscribe/check-email",
    "/subscribe/confirm",
    "/subscribe/manage",
    "/unsubscribe",
    "/sign-in",
    "/sign-in/check-email",
    "/sign-in/verify",
    "/account",
    "/journey",
    "/journey/journal",
    "/owner-testing",
    "/owner-testing/day/001",
    "/one-story",
    "/one-story/explore",
    "/one-story/engaging-with-the-story",
    "/one-story/owner-testing",
    "/one-story/owner-testing/day/001",
    "/one-story/journey/journal",
    "/one-story/subscribe/confirm",
    "/one-story/unsubscribe",
    "/api/one-story/journey/progress",
    "/api/one-story/journey/bookmarks",
    "/api/one-story/subscribe/request",
    "/api/one-story/subscribe/confirm",
    "/api/one-story/webhooks/resend",
    "/one-story/day/001",
    "/one-story/sign-in/verify",
    "/one-story/account",
    "/api/one-story/pdf/abc",
    "/api/one-story/media/cover/abc",
    "/api/one-story/auth/request",
    "/api/one-story/journal/abc",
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
