import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryDevotionView } from "@/components/one-story/one-story-devotion-view";
import {
  getAdjacentDaysInPart,
  getDevotionByDayForAdmin,
  getPartById,
} from "@/lib/one-story/db";
import {
  formatDayNumber,
  isCanonicalDayParam,
  parseDayNumberParam,
} from "@/lib/one-story/day-url";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import { renderOneStorySections, toStructuredContent } from "@/lib/one-story/render";
import { getJournalEntryForReader } from "@/lib/one-story/journal/service";
import { isDevotionBookmarked } from "@/lib/one-story/journey/bookmarks";
import { getProgressForDevotion } from "@/lib/one-story/journey/progress";
import { ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES } from "@/lib/one-story/nav-routes";
import { ONE_STORY_INTERACTIVE_PREVIEW_READER_ID } from "@/lib/one-story/preview/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "ONE STORY devotion preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

export default async function OneStoryDayPreviewPage({
  params,
}: {
  params: Promise<{ dayNumber: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { dayNumber: raw } = await params;
  const day = parseDayNumberParam(raw);
  if (!day) notFound();

  if (!isCanonicalDayParam(raw, day)) {
    permanentRedirect(`/admin/one-story/preview/day/${formatDayNumber(day)}`);
  }

  const devotion = await getDevotionByDayForAdmin(day);
  if (!devotion) notFound();

  const part = await getPartById(devotion.partId);
  const { prev, next } = await getAdjacentDaysInPart(devotion.partId, day);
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
  const media = part ? await resolveOneStoryPartMedia(part) : null;
  const hasMusic = Boolean(
    media && (media.audioSrc || media.youtubeId || media.songTitle),
  );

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
      listenHref={
        hasMusic && part
          ? `/admin/one-story/preview/parts/${part.slug}#music`
          : null
      }
      listenLabel="Listen to the Song"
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
