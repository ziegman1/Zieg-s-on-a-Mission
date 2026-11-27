import type { Metadata } from "next";
import Link from "next/link";
import { OneStoryReaderAuthNav } from "@/components/one-story/one-story-reader-auth-nav";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import {
  getOneStoryJourneyPersistenceMode,
  isOneStoryJourneyEnabled,
} from "@/lib/one-story/journey/config";
import {
  getJournalEncryptionConfigError,
  getOneStoryJournalPersistenceMode,
  isOneStoryJournalEnabled,
} from "@/lib/one-story/journal/config";
import { buildOneStoryDayHref } from "@/lib/one-story/nav-routes";
import { authorizeOneStoryOwnerTesting } from "@/lib/one-story/owner-testing/authorize";
import {
  getOneStoryOwnerTestingFixtureDays,
  isOneStoryOwnerTestingEnabled,
} from "@/lib/one-story/owner-testing/config";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  oneStoryAccountHref,
  oneStoryHomePath,
  oneStoryJourneyHref,
  oneStorySignInHref,
} from "@/lib/one-story/site";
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
  const fixtureDays = getOneStoryOwnerTestingFixtureDays();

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
  const fixtureLabels = fixtureDays.map((d) => formatDayNumber(d)).join(" · ");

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
            Authorized fixture days: {fixtureLabels} (remain DRAFT). Public{" "}
            <code>/day/…</code> routes stay inaccessible until explicitly published. Completing
            these fixtures is not completion of Part I.
          </p>
          <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
            Journal:{" "}
            {isOneStoryJournalEnabled()
              ? `enabled · ${getOneStoryJournalPersistenceMode()}${
                  getJournalEncryptionConfigError()
                    ? " · encryption not ready"
                    : " · encryption ready"
                }`
              : "disabled"}{" "}
            · Journey:{" "}
            {isOneStoryJourneyEnabled()
              ? `enabled · ${getOneStoryJourneyPersistenceMode()}`
              : "disabled"}
          </p>
        </div>

        {!authz.ok ? (
          <div style={{ textAlign: "center", marginTop: "2rem" }}>
            <p className="os-empty-note" style={{ marginBottom: "1.25rem" }}>
              {authz.error}
            </p>
            <p>
              <Link href={signIn} className="os-cta">
                Sign in to continue
              </Link>
            </p>
            <nav className="os-nav" style={{ marginTop: "1.5rem" }}>
              <Link href={home}>← ONE STORY home</Link>
            </nav>
          </div>
        ) : (
          <div style={{ textAlign: "center", marginTop: "2rem" }}>
            <OneStoryReaderAuthNav
              surface={surface}
              email={authz.email}
              showOwnerTestingHub
            />
            <div
              style={{
                marginTop: "1.5rem",
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
                justifyContent: "center",
              }}
            >
              {fixtureDays.map((day) => (
                <Link
                  key={day}
                  href={buildOneStoryDayHref(dayBase, day)}
                  className="os-cta"
                >
                  Open Day {formatDayNumber(day)}
                </Link>
              ))}
            </div>
            <nav className="os-nav" style={{ marginTop: "1.25rem" }}>
              {isOneStoryJourneyEnabled() ? (
                <Link href={oneStoryJourneyHref(surface)}>My Journey</Link>
              ) : null}
              <Link href={oneStoryAccountHref(surface)}>My Account</Link>
              <Link href={home}>← Public ONE STORY home</Link>
            </nav>
          </div>
        )}
      </div>
    </div>
  );
}
