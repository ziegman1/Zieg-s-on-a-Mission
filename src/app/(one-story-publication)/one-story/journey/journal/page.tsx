import type { Metadata } from "next";
import Link from "next/link";
import { OneStoryAgeGateShell } from "@/components/one-story/one-story-age-gate-shell";
import { OneStoryJournalHistory } from "@/components/one-story/one-story-journal-history";
import { requireOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { isOneStoryJournalEnabled } from "@/lib/one-story/journal/config";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import { getJournalHistoryForReader } from "@/lib/one-story/journey/journal-history";
import { listPublishedCatalog } from "@/lib/one-story/journey/catalog";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryNavRoutesForSurface } from "@/lib/one-story/nav-routes";
import {
  oneStoryHomePath,
  oneStoryJourneyHref,
  oneStorySignInHref,
} from "@/lib/one-story/site";
import { redirect } from "next/navigation";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "My Journal",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OneStoryJournalHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; part?: string; sort?: string; page?: string }>;
}) {
  const surface = await getOneStoryRequestSurface();

  if (
    !isOneStoryReaderAuthEnabled() ||
    !isOneStoryJourneyEnabled() ||
    !isOneStoryJournalEnabled()
  ) {
    redirect(oneStorySignInHref(surface));
  }

  const reader = await requireOneStoryReader(surface);
  const sp = await searchParams;
  const sort = sp.sort === "narrative" ? "narrative" : "recent";
  const page = sp.page ? Number.parseInt(sp.page, 10) || 1 : 1;

  const [history, catalog] = await Promise.all([
    getJournalHistoryForReader({
      readerId: reader.id,
      page,
      sort,
      partId: sp.part || null,
      query: sp.q || null,
    }),
    listPublishedCatalog().catch(() => []),
  ]);

  const partOptions = [
    ...new Map(
      catalog.map((c) => [
        c.partId,
        { partId: c.partId, label: `Part ${c.partNumber}: ${c.partTitle}` },
      ]),
    ).values(),
  ];

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryAgeGateShell needsAgeEligibility={!reader.ageConfirmedAt}>
        <OneStoryJournalHistory
          items={history.items}
          totalMatched={history.totalMatched}
          searchScopeLimit={history.searchScopeLimit}
          partOptions={partOptions}
          dayBase={oneStoryNavRoutesForSurface(surface).dayBase}
          journeyHref={oneStoryJourneyHref(surface)}
          initialQuery={sp.q ?? ""}
          initialPartId={sp.part ?? ""}
          initialSort={sort}
        />
        <div className="one-story-shell">
          <nav className="os-nav" aria-label="Home">
            <Link href={oneStoryHomePath(surface)}>ONE STORY home</Link>
          </nav>
        </div>
      </OneStoryAgeGateShell>
    </div>
  );
}
