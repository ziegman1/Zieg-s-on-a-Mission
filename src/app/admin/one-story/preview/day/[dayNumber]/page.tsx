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
  const [prevDev, nextDev] = await Promise.all([
    prev ? getDevotionByDayForAdmin(prev) : null,
    next ? getDevotionByDayForAdmin(next) : null,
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
      dayHref={(d) => `/admin/one-story/preview/day/${formatDayNumber(d)}`}
      partHref={(slug) => `/admin/one-story/preview/parts/${slug}`}
      homeHref="/admin/one-story/preview"
      editHref={`/admin/one-story/devotions/${devotion.id}`}
      statusLabel={devotion.status}
      listenHref={
        hasMusic && part
          ? `/admin/one-story/preview/parts/${part.slug}#music`
          : null
      }
      listenLabel="Listen to the Song"
    />
  );
}
