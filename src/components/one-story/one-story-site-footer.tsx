import Link from "next/link";
import type { OneStorySurface } from "@/lib/one-story/site";
import {
  getZoamPublicOrigin,
  oneStoryAboutHref,
  oneStoryPrivacyHref,
  oneStorySubscribeHref,
} from "@/lib/one-story/site";

type Props = {
  surface?: OneStorySurface;
  /** When true, show future subscribe management link as unavailable note. */
  showFutureLinks?: boolean;
};

/**
 * Minimal ONE STORY publication footer.
 * Contact email and legal policy text require owner approval before publishing specifics.
 */
export function OneStorySiteFooter({
  surface = "zoam",
  showFutureLinks = false,
}: Props) {
  const year = new Date().getFullYear();
  const zoamOrigin = getZoamPublicOrigin();

  return (
    <footer className="os-site-footer">
      <div className="os-site-footer-inner">
        <p className="os-site-footer-mark">ONE STORY</p>
        <nav className="os-site-footer-nav" aria-label="Publication">
          <Link href={oneStoryAboutHref(surface)}>About</Link>
          <Link href={oneStoryPrivacyHref(surface)}>Privacy</Link>
          {showFutureLinks ? (
            <Link href={oneStorySubscribeHref(surface)}>Subscription</Link>
          ) : null}
          <span className="os-site-footer-pending" title="Contact details pending owner approval">
            Contact
          </span>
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
