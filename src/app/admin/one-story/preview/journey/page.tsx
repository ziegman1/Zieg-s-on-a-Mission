import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryPreviewBanner } from "@/components/one-story/one-story-preview-banner";
import { OneStoryPublicationNav } from "@/components/one-story/one-story-publication-nav";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { JOURNEY_SAMPLE } from "@/lib/one-story/journey-sample-data";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "MY JOURNEY preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

export default async function OneStoryJourneyPreviewPage() {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const progressPct = Math.round(
    (JOURNEY_SAMPLE.daysCompleted / JOURNEY_SAMPLE.daysInPart) * 100,
  );

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryPreviewBanner status="Fictional sample data" />
      <p className="os-sample-banner">
        Design evaluation only · sample journal data · nothing is persisted
      </p>
      <OneStoryPublicationNav
        mode="preview"
        active="journey"
        homeHref="/admin/one-story/preview"
        exploreHref="/admin/one-story/preview"
      />

      <header className="os-journey-hero">
        <h1>MY JOURNEY</h1>
        <p>Remembering what God is revealing along the way.</p>
      </header>

      <div className="one-story-shell">
        <dl className="os-journey-stats">
          <div className="os-journey-stat">
            <dt>Current part</dt>
            <dd>
              Part {JOURNEY_SAMPLE.currentPart.partNumber}: {JOURNEY_SAMPLE.currentPart.title}
            </dd>
          </div>
          <div className="os-journey-stat">
            <dt>Days completed</dt>
            <dd>
              {JOURNEY_SAMPLE.daysCompleted} of {JOURNEY_SAMPLE.daysInPart}
            </dd>
          </div>
          <div className="os-journey-stat">
            <dt>Journal entries</dt>
            <dd>{JOURNEY_SAMPLE.journalEntryCount}</dd>
          </div>
        </dl>

        <div className="os-progress" aria-label="Part completion">
          <div className="os-progress-track">
            <div className="os-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <p className="os-progress-label">
            Part progress · {progressPct}% complete (sample)
          </p>
        </div>

        <p style={{ marginBottom: "2rem" }}>
          <Link href={JOURNEY_SAMPLE.continueHref} className="os-cta">
            Continue My Journey
          </Link>
        </p>

        <section aria-labelledby="os-journal-heading">
          <h2 id="os-journal-heading" className="os-section-heading">
            Journal
          </h2>
          <div className="os-journey-tools" aria-label="Search and filter concepts">
            <input type="search" placeholder="Search my journal (concept)" disabled />
            <select disabled aria-label="Filter by part" defaultValue="">
              <option value="">All parts</option>
              <option value="1">Part 1</option>
            </select>
            <select disabled aria-label="Filter by date" defaultValue="">
              <option value="">Any time</option>
              <option value="recent">Recent</option>
            </select>
          </div>
          <ol className="os-journal-list">
            {JOURNEY_SAMPLE.entries.map((entry) => (
              <li key={entry.id}>
                <p className="os-meta-line">{entry.updatedAtLabel}</p>
                <h3>
                  Day {formatDayNumber(entry.dayNumber)} — {entry.title}
                </h3>
                <p>{entry.excerpt}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="os-section" aria-labelledby="os-bookmarks-heading">
          <h2 id="os-bookmarks-heading" className="os-section-heading">
            Bookmarked Devotions
          </h2>
          <ul className="os-bookmark-list">
            {JOURNEY_SAMPLE.bookmarks.map((b) => (
              <li key={b.dayNumber}>
                <Link href={`/admin/one-story/preview/day/${formatDayNumber(b.dayNumber)}`}>
                  Day {formatDayNumber(b.dayNumber)} — {b.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="os-section" aria-labelledby="os-export-heading">
          <h2 id="os-export-heading" className="os-section-heading">
            Export My Journal
          </h2>
          <p className="os-empty-note">
            Future readers will be able to export their private journal (for example Markdown or
            PDF) and request full deletion. Export is not available in this design preview.
          </p>
          <button type="button" className="os-cta" disabled style={{ opacity: 0.45, cursor: "not-allowed" }}>
            Export (coming later)
          </button>
        </section>
      </div>
    </div>
  );
}
