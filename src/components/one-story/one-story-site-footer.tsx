import { ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES } from "@/lib/one-story/nav-routes";
import type { OneStorySurface } from "@/lib/one-story/site";
import { ONE_STORY_SUPPORT_EMAIL } from "@/lib/one-story/privacy/consent-copy";
import {
  getZoamPublicOrigin,
  oneStoryAboutHref,
  oneStoryEngagingHref,
  oneStoryExploreHref,
  oneStoryPrivacyHref,
  oneStorySubscribeHref,
} from "@/lib/one-story/site";

type Props = {
  surface?: OneStorySurface;
  mode?: "public" | "preview";
  /** When true, show Subscribe link to the public subscription page. */
  showSubscribe?: boolean;
  /** @deprecated Use showSubscribe. */
  showFutureLinks?: boolean;
};

/**
 * Minimal ONE STORY publication footer.
 * Contact uses the approved support@ mailbox; physical mailing address remains env-gated.
 * Uses plain anchors for internal destinations so navigation is reliable in all hosts.
 */
export function OneStorySiteFooter({
  surface = "zoam",
  mode = "public",
  showSubscribe,
  showFutureLinks = false,
}: Props) {
  const year = new Date().getFullYear();
  const zoamOrigin = getZoamPublicOrigin();
  const engagingHref =
    mode === "preview"
      ? ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.engaging
      : oneStoryEngagingHref(surface);
  const subscribeVisible = showSubscribe ?? showFutureLinks;

  return (
    <footer className="os-site-footer">
      <div className="os-site-footer-inner">
        <p className="os-site-footer-mark">ONE STORY</p>
        <nav className="os-site-footer-nav" aria-label="Publication">
          <a href={oneStoryExploreHref(surface)}>Explore the Story</a>
          <a href={engagingHref}>Engaging with the Story</a>
          <a href={oneStoryAboutHref(surface)}>About</a>
          <a href={oneStoryPrivacyHref(surface)}>Privacy</a>
          {subscribeVisible ? (
            <a href={oneStorySubscribeHref(surface)}>Subscribe</a>
          ) : null}
          <a href={`mailto:${ONE_STORY_SUPPORT_EMAIL}`}>Contact</a>
        </nav>
        <p className="os-site-footer-credit">
          A publication of{" "}
          <a href={zoamOrigin} rel="noopener noreferrer">
            Zieg&apos;s on a Mission
          </a>
          .
        </p>
        <p className="os-site-footer-copy">
          © {year} ONE STORY. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
