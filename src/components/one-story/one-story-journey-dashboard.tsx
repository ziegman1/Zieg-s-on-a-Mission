import Link from "next/link";
import { formatDayNumber } from "@/lib/one-story/day-url";
import type { JourneyDashboard } from "@/lib/one-story/journey/types";
import {
  buildOneStoryDayHref,
  buildOneStoryPartHref,
  oneStoryNavRoutesForSurface,
} from "@/lib/one-story/nav-routes";
import { formatPartHeading, formatPartRomanLabel } from "@/lib/one-story/roman";
import type { OneStorySurface } from "@/lib/one-story/site";
import { OneStoryReaderSignOutButton } from "./one-story-reader-sign-out-button";

type Props = {
  dashboard: JourneyDashboard;
  surface: OneStorySurface;
  email: string;
  accountHref: string;
  journalHref: string;
  signInHref: string;
  /** Serializable day URL base (avoids server→client function props). */
  dayBase?: string;
  /** Serializable part URL base. */
  partBase?: string;
  homeHref?: string;
  exploreHref?: string;
  /**
   * When true, progress reflects a restricted owner-testing fixture set
   * (not the eventual full Part I publication).
   */
  restrictedFixtureMode?: boolean;
};

export function OneStoryJourneyDashboard({
  dashboard,
  surface,
  email,
  accountHref,
  journalHref,
  signInHref,
  dayBase,
  partBase,
  homeHref,
  exploreHref,
  restrictedFixtureMode = false,
}: Props) {
  const routes = oneStoryNavRoutesForSurface(surface);
  const resolvedDayBase = dayBase ?? routes.dayBase;
  const resolvedPartBase = partBase ?? routes.partBase;
  const home = homeHref ?? routes.home;
  const explore = exploreHref ?? routes.explore;
  const progressPct =
    dashboard.place.publishedInPart > 0
      ? Math.round(
          (dashboard.place.completedInPart / dashboard.place.publishedInPart) * 100,
        )
      : 0;

  return (
    <div className="one-story-shell os-journey-page">
      <header className="os-journey-hero">
        <p className="os-devotion-wordmark">ONE STORY</p>
        <h1>MY JOURNEY</h1>
        <p>One story. One day at a time.</p>
      </header>

      {dashboard.simulated ? (
        <p className="os-sample-banner">Simulated persistence · not written to the shared database</p>
      ) : null}
      {restrictedFixtureMode && !dashboard.simulated ? (
        <p className="os-sample-banner">
          Restricted owner testing · progress shown for authorized draft fixtures only — not
          completion of Part I
        </p>
      ) : null}

      <section className="os-journey-section" aria-labelledby="os-place-heading">
        <h2 id="os-place-heading" className="os-section-heading">
          Your place in the story
        </h2>
        {dashboard.place.partNumber != null ? (
          <>
            <p className="os-journey-place-line">
              {formatPartHeading(dashboard.place.partNumber)}: {dashboard.place.partTitle}
            </p>
            <p className="os-empty-note">
              {dashboard.place.completedInPart} of {dashboard.place.publishedInPart} devotion
              {dashboard.place.publishedInPart === 1 ? "" : "s"} marked complete in this part
            </p>
            <div className="os-progress" aria-label="Part progress">
              <div className="os-progress-track">
                <div className="os-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <p className="os-progress-label">A quiet marker of where you are — not a score</p>
            </div>
          </>
        ) : (
          <p className="os-empty-note">
            Published devotionals will appear here when the narrative opens.
          </p>
        )}
      </section>

      <section className="os-journey-section" aria-labelledby="os-continue-heading">
        <h2 id="os-continue-heading" className="os-section-heading">
          Continue your journey
        </h2>
        {dashboard.continueTarget ? (
          <>
            <p className="os-journey-place-line">
              Day {formatDayNumber(dashboard.continueTarget.dayNumber)} —{" "}
              {dashboard.continueTarget.title}
            </p>
            <p className="os-empty-note">
              {formatPartHeading(dashboard.continueTarget.partNumber)}:{" "}
              {dashboard.continueTarget.partTitle}
            </p>
            <p style={{ marginTop: "1.25rem" }}>
              <Link
                href={buildOneStoryDayHref(resolvedDayBase, dashboard.continueTarget.dayNumber)}
                className="os-cta"
              >
                Continue My Journey
              </Link>
            </p>
          </>
        ) : dashboard.allPublishedComplete ? (
          <p className="os-empty-note">
            {restrictedFixtureMode
              ? "You have marked every authorized test fixture complete. This is not completion of Part I — the full narrative remains unpublished."
              : "You have marked every currently published devotion complete. When new days are released, they will appear here. You may still freely revisit any day."}
          </p>
        ) : (
          <p className="os-empty-note">
            {restrictedFixtureMode
              ? "No authorized fixtures are available right now."
              : "No published devotionals are available yet. Explore when the story opens."}
          </p>
        )}
      </section>

      <section className="os-journey-section" aria-labelledby="os-journal-heading">
        <h2 id="os-journal-heading" className="os-section-heading">
          My Journal
        </h2>
        <p className="os-empty-note" style={{ marginBottom: "1rem" }}>
          A record of what you are discovering along the way.
        </p>
        {dashboard.recentJournal.length === 0 ? (
          <p className="os-empty-note">No reflections yet. MY RESPONSE lives within each devotion.</p>
        ) : (
          <ol className="os-journal-list">
            {dashboard.recentJournal.map((entry) => (
              <li key={entry.id}>
                <p className="os-meta-line">
                  {entry.dayNumber != null
                    ? `Day ${formatDayNumber(entry.dayNumber)}`
                    : "Personal reflection"}
                  {entry.title ? ` — ${entry.title}` : ""}
                </p>
                <p>{entry.excerpt}</p>
                {entry.devotionAvailable && entry.dayNumber != null ? (
                  <Link
                    href={buildOneStoryDayHref(resolvedDayBase, entry.dayNumber)}
                    className="os-inline-home"
                  >
                    Return to devotion
                  </Link>
                ) : (
                  <span className="os-empty-note">Devotion no longer public · your words remain</span>
                )}
              </li>
            ))}
          </ol>
        )}
        <p style={{ marginTop: "1rem" }}>
          <Link href={journalHref} className="os-inline-home">
            View journal history
            {dashboard.journalEntryCount > 0 ? ` (${dashboard.journalEntryCount})` : ""}
          </Link>
        </p>
      </section>

      <section className="os-journey-section" aria-labelledby="os-bookmarks-heading">
        <h2 id="os-bookmarks-heading" className="os-section-heading">
          My Bookmarks
        </h2>
        {dashboard.bookmarks.length === 0 ? (
          <p className="os-empty-note">No bookmarks yet. Save a day from within a devotion.</p>
        ) : (
          <ul className="os-bookmark-list">
            {dashboard.bookmarks.map((b) => (
              <li key={b.devotionId}>
                {b.devotionAvailable && b.dayNumber != null ? (
                  <Link href={buildOneStoryDayHref(resolvedDayBase, b.dayNumber)}>
                    Day {formatDayNumber(b.dayNumber)}
                    {b.title ? ` — ${b.title}` : ""}
                  </Link>
                ) : (
                  <span>Saved devotion (no longer public)</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="os-journey-section" aria-labelledby="os-explore-heading">
        <h2 id="os-explore-heading" className="os-section-heading">
          Explore the story
        </h2>
        <p className="os-empty-note" style={{ marginBottom: "1rem" }}>
          Freely visit any published part or day — progress never locks the narrative.
        </p>
        <ul className="os-bookmark-list">
          {dashboard.partProgress.map((p) => (
            <li key={p.partId}>
              <Link href={buildOneStoryPartHref(resolvedPartBase, p.partSlug)}>
                {formatPartRomanLabel(p.partNumber)}: {p.partTitle}
              </Link>
              <span className="os-empty-note">
                {" "}
                · {p.completedCount} of {p.publishedCount} complete
              </span>
            </li>
          ))}
        </ul>
        <p style={{ marginTop: "1rem", display: "flex", flexWrap: "wrap", gap: "0.75rem 1.25rem" }}>
          <Link href={explore} className="os-inline-home">
            Explore the Story
          </Link>
          <Link href={home} className="os-inline-home">
            ONE STORY home
          </Link>
        </p>
      </section>

      <section className="os-journey-section" aria-labelledby="os-account-heading">
        <h2 id="os-account-heading" className="os-section-heading">
          My Account
        </h2>
        <p className="os-empty-note">Signed in as {email}</p>
        <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
          Daily devotion email preferences will live here in a later phase. Creating an account
          never subscribes you to email.
        </p>
        <p style={{ marginTop: "1rem" }}>
          <Link href={accountHref} className="os-inline-home">
            Account settings
          </Link>
        </p>
        <div style={{ marginTop: "1.25rem" }}>
          <OneStoryReaderSignOutButton signInHref={signInHref} />
        </div>
      </section>
    </div>
  );
}
