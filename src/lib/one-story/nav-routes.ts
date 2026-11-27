import { formatDayNumber } from "@/lib/one-story/day-url";
import type { OneStorySurface } from "@/lib/one-story/site";

/**
 * Serializable navigation bases for ONE STORY surfaces.
 * Prefer these over function props that cannot cross the server→client boundary.
 */
export type OneStoryNavRoutes = {
  /** e.g. "/one-story/day" | "/day" | "/admin/one-story/preview/day" */
  dayBase: string;
  /** e.g. "/one-story/parts" | "/parts" | "/admin/one-story/preview/parts" */
  partBase: string;
  home: string;
  explore: string;
  engaging: string;
};

export const ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES: OneStoryNavRoutes = {
  dayBase: "/admin/one-story/preview/day",
  partBase: "/admin/one-story/preview/parts",
  home: "/admin/one-story/preview",
  explore: "/admin/one-story/preview/explore",
  engaging: "/admin/one-story/preview/engaging-with-the-story",
};

export function oneStoryNavRoutesForSurface(surface: OneStorySurface): OneStoryNavRoutes {
  if (surface === "standalone") {
    return {
      dayBase: "/day",
      partBase: "/parts",
      home: "/",
      explore: "/explore",
      engaging: "/engaging-with-the-story",
    };
  }
  return {
    dayBase: "/one-story/day",
    partBase: "/one-story/parts",
    home: "/one-story",
    explore: "/one-story/explore",
    engaging: "/one-story/engaging-with-the-story",
  };
}

export function buildOneStoryDayHref(dayBase: string, dayNumber: number): string {
  return `${dayBase.replace(/\/$/, "")}/${formatDayNumber(dayNumber)}`;
}

export function buildOneStoryPartHref(partBase: string, slug: string): string {
  return `${partBase.replace(/\/$/, "")}/${encodeURIComponent(slug)}`;
}
