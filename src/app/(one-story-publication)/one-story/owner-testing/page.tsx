import type { Metadata } from "next";
import Link from "next/link";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { buildOneStoryDayHref } from "@/lib/one-story/nav-routes";
import { authorizeOneStoryOwnerTesting } from "@/lib/one-story/owner-testing/authorize";
import {
  getOneStoryOwnerTestingFixtureDay,
  isOneStoryOwnerTestingEnabled,
} from "@/lib/one-story/owner-testing/config";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath, oneStorySignInHref } from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Owner testing",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Restricted owner-only lab entry. Distinct from admin simulated preview.
 * Does not publish content or enable public registration.
 */
export default async function OneStoryOwnerTestingHubPage() {
  const surface = await getOneStoryRequestSurface();
  const home = oneStoryHomePath(surface);
  const signIn = oneStorySignInHref(surface);
  const dayBase =
    surface === "standalone"
      ? "/owner-testing/day"
      : "/one-story/owner-testing/day";
  const fixtureDay = getOneStoryOwnerTestingFixtureDay();
  const fixtureHref = buildOneStoryDayHref(dayBase, fixtureDay);

  if (!isOneStoryOwnerTestingEnabled() || !isOneStoryReaderAuthEnabled()) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <h1 className="os-devotion-title">Owner testing unavailable</h1>
          <p className="os-empty-note">
            Owner testing is disabled. Public prelaunch and draft content remain unpublished.
          </p>
          <nav className="os-nav">
            <Link href={home}>← ONE STORY home</Link>
          </nav>
        </div>
      </div>
    );
  }

  const reader = await getAuthorizedOneStoryReader();
  const authz = authorizeOneStoryOwnerTesting(reader);

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY · OWNER TESTING</p>
          <h1 className="os-devotion-title">Restricted production lab</h1>
        </header>

        <div className="os-intro" style={{ maxWidth: "40rem", margin: "0 auto" }}>
          <p>
            This surface uses <strong>real database persistence</strong> for an allowlisted owner
            identity. It is not the admin simulated preview. Public day routes, publication status,
            and automated delivery remain unchanged.
          </p>
          <p>
            Fixture devotion: Day {formatDayNumber(fixtureDay)} (may remain DRAFT). Public{" "}
            <code>/day/{formatDayNumber(fixtureDay)}</code> stays unpublished until explicitly
            published.
          </p>
        </div>

        {!authz.ok ? (
          <div style={{ textAlign: "center", marginTop: "2rem" }}>
            <p className="os-empty-note">{authz.error}</p>
            <nav className="os-nav">
              <Link href={signIn}>Sign in</Link>
              <Link href={home}>← ONE STORY home</Link>
            </nav>
          </div>
        ) : (
          <div style={{ textAlign: "center", marginTop: "2rem" }}>
            <p className="os-empty-note">Signed in as {authz.email}</p>
            <p>
              <Link href={fixtureHref} className="os-cta">
                Open fixture Day {formatDayNumber(fixtureDay)}
              </Link>
            </p>
            <nav className="os-nav">
              <Link href={home}>← Public ONE STORY home</Link>
            </nav>
          </div>
        )}
      </div>
    </div>
  );
}
