import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryJourneyDashboard } from "@/components/one-story/one-story-journey-dashboard";
import { OneStoryPreviewBanner } from "@/components/one-story/one-story-preview-banner";
import { OneStoryPreviewResetControl } from "@/components/one-story/one-story-preview-reset";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { buildJourneyDashboard } from "@/lib/one-story/journey/dashboard";
import { seedJourneyPreviewScenario } from "@/lib/one-story/journey/mock-store";
import { saveJournalEntryForReader } from "@/lib/one-story/journal/service";
import { mockClearJournalReader } from "@/lib/one-story/journal/mock-store";
import { listAdminPreviewCatalog } from "@/lib/one-story/preview/admin-catalog";
import {
  ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
  ONE_STORY_SCENARIO_PREVIEW_READER_ID,
} from "@/lib/one-story/preview/constants";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "MY JOURNEY preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

const FICTIONAL_CATALOG = [
  {
    id: "preview_dev_1",
    dayNumber: 1,
    title: "Before the Beginning",
    partId: "preview_part_1",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
    partSlug: "where-are-you",
  },
  {
    id: "preview_dev_2",
    dayNumber: 2,
    title: "The First Word",
    partId: "preview_part_1",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
    partSlug: "where-are-you",
  },
  {
    id: "preview_dev_3",
    dayNumber: 3,
    title: "Beyond the Beginning",
    partId: "preview_part_1",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
    partSlug: "where-are-you",
  },
  {
    id: "preview_dev_4",
    dayNumber: 4,
    title: "A Shoreline for Chaos",
    partId: "preview_part_1",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
    partSlug: "where-are-you",
  },
];

const SCENARIO_NAMES = [
  "new",
  "partial",
  "complete",
  "out-of-order",
  "empty-journal",
] as const;

function isScenario(raw: string | undefined): raw is (typeof SCENARIO_NAMES)[number] {
  return Boolean(raw && (SCENARIO_NAMES as readonly string[]).includes(raw));
}

export default async function OneStoryJourneyPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { scenario: rawScenario } = await searchParams;
  const scenarioMode = isScenario(rawScenario?.trim());
  const scenario = scenarioMode ? (rawScenario!.trim() as (typeof SCENARIO_NAMES)[number]) : null;

  if (scenarioMode && scenario) {
    const catalog = FICTIONAL_CATALOG;
    seedJourneyPreviewScenario(
      ONE_STORY_SCENARIO_PREVIEW_READER_ID,
      scenario,
      catalog.map((c) => c.id),
    );
    mockClearJournalReader(ONE_STORY_SCENARIO_PREVIEW_READER_ID);
    if (scenario !== "new" && scenario !== "empty-journal") {
      const sample = [
        "I am struck that God does not begin with my need, but with His own fullness.",
        "If God is not confined to the timeline He created, then my anxiety may be misplaced trust.",
        "Obedience does not wait for comprehension.",
      ];
      for (let i = 0; i < Math.min(sample.length, catalog.length); i += 1) {
        await saveJournalEntryForReader({
          readerId: ONE_STORY_SCENARIO_PREVIEW_READER_ID,
          devotionId: catalog[i]!.id,
          plaintext: sample[i]!,
          expectedRevision: 0,
          forceMock: true,
          allowUnpublished: true,
        });
      }
    }

    const dashboard = await buildJourneyDashboard({
      readerId: ONE_STORY_SCENARIO_PREVIEW_READER_ID,
      forceMock: true,
      catalogOverride: catalog,
    });

    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <OneStoryPreviewBanner status="Fictional scenario fixture" />
        <p className="os-sample-banner">
          Design fixture · fictional 4-day catalog · scenario: {scenario} · does not use imported
          Part I drafts or interactive preview activity
        </p>

        <div className="one-story-shell" style={{ paddingBottom: "0.5rem" }}>
          <p className="os-empty-note">
            <Link href="/admin/one-story/preview/journey">← Interactive reader preview</Link>
            {" · Fixtures: "}
            {SCENARIO_NAMES.map((s, i) => (
              <span key={s}>
                {i > 0 ? " · " : null}
                <Link href={`/admin/one-story/preview/journey?scenario=${s}`}>{s}</Link>
              </span>
            ))}
          </p>
        </div>

        {dashboard ? (
          <OneStoryJourneyDashboard
            dashboard={dashboard}
            surface="zoam"
            email="scenario@example.local"
            accountHref="/admin/one-story/preview"
            journalHref="/admin/one-story/preview/journey"
            signInHref="/admin/login"
            dayBase="/admin/one-story/preview/day"
            partBase="/admin/one-story/preview/parts"
            homeHref="/admin/one-story/preview"
            exploreHref="/admin/one-story/preview/explore"
          />
        ) : null}
      </div>
    );
  }

  const catalog = await listAdminPreviewCatalog();
  const dashboard = await buildJourneyDashboard({
    readerId: ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
    forceMock: true,
    catalogOverride: catalog,
  });

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryPreviewBanner status="Interactive simulated reader" />
      <p className="os-sample-banner">
        Integrated preview · actual imported draft catalog ({catalog.length} devotion
        {catalog.length === 1 ? "" : "s"}) · mock persistence shared with devotion preview · not
        written to the shared database
      </p>

      <div className="one-story-shell" style={{ paddingBottom: "0.75rem" }}>
        <p className="os-empty-note">
          Activity from devotion preview (journal, bookmarks, completion) appears here. Fictional
          fixtures:{" "}
          {SCENARIO_NAMES.map((s, i) => (
            <span key={s}>
              {i > 0 ? " · " : null}
              <Link href={`/admin/one-story/preview/journey?scenario=${s}`}>{s}</Link>
            </span>
          ))}
        </p>
        <OneStoryPreviewResetControl />
      </div>

      {dashboard ? (
        <OneStoryJourneyDashboard
          dashboard={dashboard}
          surface="zoam"
          email="preview@example.local"
          accountHref="/admin/one-story/preview"
          journalHref="/admin/one-story/preview/journey"
          signInHref="/admin/login"
          dayBase="/admin/one-story/preview/day"
          partBase="/admin/one-story/preview/parts"
          homeHref="/admin/one-story/preview"
          exploreHref="/admin/one-story/preview/explore"
        />
      ) : null}
    </div>
  );
}
