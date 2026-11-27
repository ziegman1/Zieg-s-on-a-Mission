import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryDevotionView } from "@/components/one-story/one-story-devotion-view";
import {
  getAdjacentDaysInPart,
  getDevotionByDayForAdmin,
  getDevotionById,
  getPartById,
} from "@/lib/one-story/db";
import { getJournalEntryForReader } from "@/lib/one-story/journal/service";
import { isDevotionBookmarked } from "@/lib/one-story/journey/bookmarks";
import { getProgressForDevotion } from "@/lib/one-story/journey/progress";
import { ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES } from "@/lib/one-story/nav-routes";
import { ONE_STORY_INTERACTIVE_PREVIEW_READER_ID } from "@/lib/one-story/preview/constants";
import { renderOneStorySections, toStructuredContent } from "@/lib/one-story/render";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "ONE STORY devotion preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

/** Legacy id-based preview — reuses the public devotion presentation. */
export default async function OneStoryDevotionPreviewByIdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { id } = await params;
  const devotion = await getDevotionById(id);
  if (!devotion) notFound();

  const part = await getPartById(devotion.partId);
  const { prev, next } = await getAdjacentDaysInPart(devotion.partId, devotion.dayNumber);
  const [prevDev, nextDev, initialEntry, progress, bookmarked] = await Promise.all([
    prev ? getDevotionByDayForAdmin(prev) : null,
    next ? getDevotionByDayForAdmin(next) : null,
    getJournalEntryForReader({
      readerId: ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
      devotionId: devotion.id,
      forceMock: true,
      allowUnpublished: true,
    }),
    getProgressForDevotion({
      readerId: ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
      devotionId: devotion.id,
      forceMock: true,
    }),
    isDevotionBookmarked({
      readerId: ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
      devotionId: devotion.id,
      forceMock: true,
    }),
  ]);
  const content = toStructuredContent(devotion, part);
  const sections = renderOneStorySections(content, "web");

  return (
    <OneStoryDevotionView
      content={content}
      sections={sections}
      part={part}
      prevDay={prev}
      nextDay={next}
      prevTitle={prevDev?.title ?? null}
      nextTitle={nextDev?.title ?? null}
      mode="preview"
      dayBase={ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.dayBase}
      partBase={ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.partBase}
      homeHref={ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.home}
      exploreHref={ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.explore}
      engagingHref={ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.engaging}
      editHref={`/admin/one-story/devotions/${devotion.id}`}
      statusLabel={devotion.status}
      myResponse={{
        devotionId: devotion.id,
        mode: "preview",
        initialEntry,
      }}
      personal={{
        devotionId: devotion.id,
        completed: Boolean(progress?.completed),
        bookmarked,
        mode: "preview",
        progressApiPath: "/api/one-story/journey/preview/progress",
        bookmarkApiPath: "/api/one-story/journey/preview/bookmarks",
      }}
    />
  );
}
