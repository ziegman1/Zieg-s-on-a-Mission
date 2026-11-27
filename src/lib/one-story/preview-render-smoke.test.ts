import { describe, expect, it } from "vitest";
import { getDevotionByDayForAdmin, getPartById } from "@/lib/one-story/db";
import {
  ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES,
  buildOneStoryDayHref,
} from "@/lib/one-story/nav-routes";
import { renderOneStorySections, toStructuredContent } from "@/lib/one-story/render";

/**
 * Read-only smoke: every imported Part I day must structure-render and keep
 * admin-preview day URLs (never public draft paths).
 */
describe("ONE STORY admin preview devotion render smoke", () => {
  it(
    "renders structured content for days 001–042 with admin preview hrefs",
    async () => {
      if (!process.env.DATABASE_URL) {
        // Local owner verification uses dotenv; CI without DB skips this read-only smoke.
        return;
      }
      const failures: string[] = [];
      for (let day = 1; day <= 42; day++) {
        try {
          const devotion = await getDevotionByDayForAdmin(day);
          if (!devotion) {
            failures.push(`day ${day}: missing`);
            continue;
          }
          const part = await getPartById(devotion.partId);
          const content = toStructuredContent(devotion, part);
          const sections = renderOneStorySections(content, "web");
          if (!content.title?.trim()) failures.push(`day ${day}: empty title`);
          if (!sections.some((s) => s.html)) failures.push(`day ${day}: no HTML sections`);
          const href = buildOneStoryDayHref(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.dayBase, day);
          if (!href.startsWith("/admin/one-story/preview/day/")) {
            failures.push(`day ${day}: non-preview href ${href}`);
          }
          if (href.includes("/one-story/day/") && !href.includes("/admin/")) {
            failures.push(`day ${day}: leaked to public path ${href}`);
          }
        } catch (e) {
          failures.push(`day ${day}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      expect(failures).toEqual([]);
    },
    // Remote production DB round-trips for 42 days can exceed 60s locally.
    180_000,
  );
});
