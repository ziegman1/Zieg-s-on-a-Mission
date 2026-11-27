import Link from "next/link";
import { OneStoryReaderSignOutButton } from "@/components/one-story/one-story-reader-sign-out-button";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import { isOneStoryOwnerTestingEnabled } from "@/lib/one-story/owner-testing/config";
import type { OneStorySurface } from "@/lib/one-story/site";
import {
  getOneStoryPathPrefix,
  oneStoryAccountHref,
  oneStoryJourneyHref,
  oneStorySignInHref,
} from "@/lib/one-story/site";

/**
 * Authenticated reader chrome for allowlisted / signed-in surfaces.
 * Render only after server-side authorization — never cache across users.
 */
export function OneStoryReaderAuthNav({
  surface,
  email,
  showOwnerTestingHub = false,
}: {
  surface: OneStorySurface;
  email: string;
  /** True only when authorizeOneStoryOwnerTesting succeeded. */
  showOwnerTestingHub?: boolean;
}) {
  const journeyEnabled = isOneStoryJourneyEnabled();
  const ownerHub =
    showOwnerTestingHub && isOneStoryOwnerTestingEnabled()
      ? `${getOneStoryPathPrefix(surface)}/owner-testing`
      : null;

  return (
    <div className="os-reader-auth-nav" data-nosnippet>
      <p className="os-reader-auth-nav-identity">Signed in as {email}</p>
      <nav className="os-reader-auth-nav-links" aria-label="Your ONE STORY account">
        {ownerHub ? (
          <Link href={ownerHub} className="os-cta os-cta-compact">
            Owner testing
          </Link>
        ) : null}
        {journeyEnabled ? (
          <Link href={oneStoryJourneyHref(surface)} className="os-cta os-cta-compact">
            My Journey
          </Link>
        ) : null}
        <Link href={oneStoryAccountHref(surface)} className="os-cta os-cta-compact">
          My Account
        </Link>
        <OneStoryReaderSignOutButton signInHref={oneStorySignInHref(surface)} />
      </nav>
    </div>
  );
}
