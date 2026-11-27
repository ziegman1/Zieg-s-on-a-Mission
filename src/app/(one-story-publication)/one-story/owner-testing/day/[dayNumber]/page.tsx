import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { OneStoryDevotionView } from "@/components/one-story/one-story-devotion-view";
import {
  formatDayNumber,
  isCanonicalDayParam,
  parseDayNumberParam,
} from "@/lib/one-story/day-url";
import { getDevotionByDayForAdmin, getPartById } from "@/lib/one-story/db";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { isOneStoryJournalEnabled } from "@/lib/one-story/journal/config";
import { getJournalEntryForReader } from "@/lib/one-story/journal/service";
import { isDevotionBookmarked } from "@/lib/one-story/journey/bookmarks";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import { getProgressForDevotion } from "@/lib/one-story/journey/progress";
import { oneStoryNavRoutesForSurface } from "@/lib/one-story/nav-routes";
import { OneStoryReaderAuthNav } from "@/components/one-story/one-story-reader-auth-nav";
import { authorizeOneStoryOwnerTesting } from "@/lib/one-story/owner-testing/authorize";
import { isOneStoryOwnerTestingEnabled } from "@/lib/one-story/owner-testing/config";
import { isOwnerTestingFixtureDay } from "@/lib/one-story/owner-testing/fixture";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { renderOneStorySections, toStructuredContent } from "@/lib/one-story/render";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  oneStoryHomePath,
  oneStoryPrivacyHref,
  oneStorySignInHref,
} from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Owner testing devotion",
  robots: { index: false, follow: false, nocache: true },
};

type Params = { params: Promise<{ dayNumber: string }> };

/**
 * Owner-testing devotion loader: may read DRAFT rows for allowlisted owners only.
 * Public /day/[n] continues to require PUBLISHED.
 */
export default async function OneStoryOwnerTestingDayPage({ params }: Params) {
  const surface = await getOneStoryRequestSurface();
  const home = oneStoryHomePath(surface);
  const signIn = oneStorySignInHref(surface);
  const dayBase =
    surface === "standalone"
      ? "/owner-testing/day"
      : "/one-story/owner-testing/day";
  const hubHref =
    surface === "standalone" ? "/owner-testing" : "/one-story/owner-testing";

  if (!isOneStoryOwnerTestingEnabled() || !isOneStoryReaderAuthEnabled()) {
    notFound();
  }

  const reader = await getAuthorizedOneStoryReader();
  const authz = authorizeOneStoryOwnerTesting(reader);
  if (!authz.ok) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <h1 className="os-devotion-title">Restricted access</h1>
          <p className="os-empty-note" style={{ marginBottom: "1.25rem" }}>
            {authz.error}
          </p>
          <p style={{ textAlign: "center" }}>
            <Link href={signIn} className="os-cta">
              Sign in to continue
            </Link>
          </p>
          <nav className="os-nav" style={{ marginTop: "1.5rem" }}>
            <Link href={hubHref}>Owner testing hub</Link>
            <Link href={home}>← Public home</Link>
          </nav>
        </div>
      </div>
    );
  }

  const { dayNumber: raw } = await params;
  const day = parseDayNumberParam(raw);
  if (!day) notFound();
  if (!isCanonicalDayParam(raw, day)) {
    permanentRedirect(`${dayBase}/${formatDayNumber(day)}`);
  }

  // Narrow fixture surface: only explicitly authorized fixture days (default 001–002).
  if (!isOwnerTestingFixtureDay(day)) {
    notFound();
  }

  const devotion = await getDevotionByDayForAdmin(day);
  if (!devotion) notFound();

  const part = await getPartById(devotion.partId);
  const content = toStructuredContent(devotion, part, surface);
  const sections = renderOneStorySections(content, "web");
  const routes = oneStoryNavRoutesForSurface(surface);

  const [initialEntry, progress, bookmarked] = await Promise.all([
    isOneStoryJournalEnabled()
      ? getJournalEntryForReader({
          readerId: authz.readerId,
          devotionId: devotion.id,
          allowUnpublished: true,
        })
      : Promise.resolve(null),
    isOneStoryJourneyEnabled()
      ? getProgressForDevotion({
          readerId: authz.readerId,
          devotionId: devotion.id,
        })
      : Promise.resolve(null),
    isOneStoryJourneyEnabled()
      ? isDevotionBookmarked({
          readerId: authz.readerId,
          devotionId: devotion.id,
        })
      : Promise.resolve(false),
  ]);

  return (
    <>
      <div
        className={`one-story-root ${oneStoryFontVariables}`}
        style={{
          padding: "0.65rem 1.25rem",
          borderBottom: "1px solid rgba(52,54,56,0.14)",
          textAlign: "center",
        }}
      >
        <OneStoryReaderAuthNav
          surface={surface}
          email={authz.email}
          showOwnerTestingHub
        />
        <p className="os-empty-note" style={{ margin: "0.5rem 0 0", fontSize: "0.85rem" }}>
          Owner testing — real persistence · status {devotion.status} ·{" "}
          <Link href={hubHref}>Lab hub</Link>
        </p>
      </div>
      <OneStoryDevotionView
        content={{
          ...content,
          path: `${dayBase}/${formatDayNumber(day)}`,
        }}
        sections={sections}
        part={part}
        prevDay={null}
        nextDay={null}
        mode="public"
        dayBase={dayBase}
        partBase={routes.partBase}
        homeHref={hubHref}
        exploreHref={routes.explore}
        engagingHref={routes.engaging}
        allowPublicShare={false}
        myResponse={
          isOneStoryJournalEnabled()
            ? {
                devotionId: devotion.id,
                mode: "editor",
                signInHref: signIn,
                privacyHref: oneStoryPrivacyHref(surface),
                initialEntry,
                needsJournalConsent: !reader!.hasActiveJournalConsent,
                needsAgeEligibility: !reader!.ageConfirmedAt,
              }
            : null
        }
        personal={
          isOneStoryJourneyEnabled()
            ? {
                devotionId: devotion.id,
                completed: Boolean(progress?.completed),
                bookmarked,
                mode: "editor",
                signInHref: signIn,
              }
            : null
        }
      />
    </>
  );
}
