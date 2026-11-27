import type { Metadata } from "next";
import Link from "next/link";
import { OneStoryJourneyDashboard } from "@/components/one-story/one-story-journey-dashboard";
import { requireOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import {
  oneStoryAccountHref,
  oneStoryJournalHistoryHref,
} from "@/lib/one-story/reader-auth/paths";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { buildJourneyDashboard } from "@/lib/one-story/journey/dashboard";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath, oneStorySignInHref } from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "My Journey",
  robots: { index: false, follow: false, nocache: true },
  description: "Your private ONE STORY journey.",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OneStoryJourneyPage() {
  const surface = await getOneStoryRequestSurface();

  if (!isOneStoryReaderAuthEnabled() || !isOneStoryJourneyEnabled()) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <header className="os-devotion-header">
            <p className="os-devotion-wordmark">ONE STORY</p>
            <h1 className="os-devotion-title">MY JOURNEY</h1>
          </header>
          <p
            className="os-empty-note"
            style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}
          >
            My Journey — reading progress, bookmarks, and private responses — will arrive when
            personal accounts are ready. Published devotionals remain free to read without signing
            in.
          </p>
          <nav className="os-nav" aria-label="Journey navigation">
            <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
          </nav>
        </div>
      </div>
    );
  }

  const reader = await requireOneStoryReader(surface);
  const dashboard = await buildJourneyDashboard({ readerId: reader.id });

  if (!dashboard) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            Unable to load your journey right now.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryJourneyDashboard
        dashboard={dashboard}
        surface={surface}
        email={reader.email}
        accountHref={oneStoryAccountHref(surface)}
        journalHref={oneStoryJournalHistoryHref(surface)}
        signInHref={oneStorySignInHref(surface)}
      />
    </div>
  );
}
