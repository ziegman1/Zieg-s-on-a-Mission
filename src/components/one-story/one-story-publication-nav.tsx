import Link from "next/link";
import type { OneStoryViewMode } from "./one-story-devotion-view";

type Props = {
  mode?: OneStoryViewMode;
  active?: "home" | "explore" | "journey" | "email";
  homeHref?: string;
  exploreHref?: string;
};

/**
 * Restrained ONE STORY sub-navigation.
 * Public mode only exposes functional destinations.
 * Preview mode may show future destinations with clear labels.
 */
export function OneStoryPublicationNav({
  mode = "public",
  active = "home",
  homeHref = "/one-story",
  exploreHref = "/one-story/explore",
}: Props) {
  const isPreview = mode === "preview";

  return (
    <nav className="os-pub-nav os-font-ui" aria-label="ONE STORY">
      <Link
        href={homeHref}
        className={active === "home" ? "is-active" : undefined}
        aria-current={active === "home" ? "page" : undefined}
      >
        ONE STORY Home
      </Link>
      <Link
        href={exploreHref}
        className={active === "explore" ? "is-active" : undefined}
        aria-current={active === "explore" ? "page" : undefined}
      >
        Explore the Story
      </Link>
      {isPreview ? (
        <Link
          href="/admin/one-story/preview/journey"
          className={active === "journey" ? "is-active" : undefined}
          aria-current={active === "journey" ? "page" : undefined}
        >
          My Journey <span className="os-nav-future">Preview</span>
        </Link>
      ) : null}
      {isPreview ? (
        <span className="os-nav-disabled" title="Not available yet">
          Daily Devotions by Email <span className="os-nav-future">Coming later</span>
        </span>
      ) : null}
    </nav>
  );
}
