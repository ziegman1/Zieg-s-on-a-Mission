import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, permanentRedirect } from "next/navigation";
import { OneStoryDevotionView } from "@/components/one-story/one-story-devotion-view";
import {
  getAdjacentPublishedDays,
  getPartById,
  getPublishedDevotionByDay,
} from "@/lib/one-story/db";
import {
  formatDayNumber,
  isCanonicalDayParam,
  parseDayNumberParam,
} from "@/lib/one-story/day-url";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { renderOneStorySections, toStructuredContent } from "@/lib/one-story/render";
import {
  absoluteOneStoryCanonicalDayUrl,
  oneStoryDayHref,
  oneStoryHomePath,
  oneStoryPartHref,
} from "@/lib/one-story/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ dayNumber: string }>;
}): Promise<Metadata> {
  const { dayNumber: raw } = await params;
  const day = parseDayNumberParam(raw);
  if (!day) return { title: "Not found", robots: { index: false, follow: false } };
  try {
    const devotion = await getPublishedDevotionByDay(day);
    if (!devotion) return { title: "Not found", robots: { index: false, follow: false } };
    const description =
      devotion.thought.replace(/\s+/g, " ").trim().slice(0, 160) ||
      `ONE STORY Day ${formatDayNumber(day)}`;
    const canonical = absoluteOneStoryCanonicalDayUrl(day);
    return {
      title: `Day ${formatDayNumber(day)}: ${devotion.title}`,
      description,
      alternates: { canonical },
      openGraph: {
        title: `Day ${formatDayNumber(day)}: ${devotion.title}`,
        description,
        url: canonical,
        type: "article",
        siteName: "ONE STORY",
      },
      twitter: {
        card: "summary",
        title: `Day ${formatDayNumber(day)}: ${devotion.title}`,
        description,
      },
    };
  } catch {
    return { title: "ONE STORY", robots: { index: false } };
  }
}

export default async function OneStoryDayPage({
  params,
}: {
  params: Promise<{ dayNumber: string }>;
}) {
  // Opt into a true request so unpublished days can emit HTTP 404 (not a soft shell 200).
  await connection();
  const surface = await getOneStoryRequestSurface();
  const { dayNumber: raw } = await params;
  const day = parseDayNumberParam(raw);
  if (!day) notFound();

  if (!isCanonicalDayParam(raw, day)) {
    permanentRedirect(oneStoryDayHref(day, surface));
  }

  const devotion = await getPublishedDevotionByDay(day).catch(() => null);
  if (!devotion) notFound();

  const part = devotion.partId ? await getPartById(devotion.partId) : null;
  if (!part || part.status !== "PUBLISHED") notFound();

  const { prev, next } = await getAdjacentPublishedDays(day);
  const [prevDev, nextDev] = await Promise.all([
    prev ? getPublishedDevotionByDay(prev) : null,
    next ? getPublishedDevotionByDay(next) : null,
  ]);
  const content = toStructuredContent(devotion, part, surface);
  const sections = renderOneStorySections(content, "web");
  const media = await resolveOneStoryPartMedia(part);
  const hasMusic = Boolean(media.audioSrc || media.youtubeId || media.songTitle);

  return (
    <OneStoryDevotionView
      content={content}
      sections={sections}
      part={part}
      prevDay={prev}
      nextDay={next}
      prevTitle={prevDev?.title ?? null}
      nextTitle={nextDev?.title ?? null}
      mode="public"
      dayHref={(d) => oneStoryDayHref(d, surface)}
      partHref={(slug) => oneStoryPartHref(slug, surface)}
      homeHref={oneStoryHomePath(surface)}
      listenHref={
        hasMusic ? `${oneStoryPartHref(part.slug, surface)}#music` : null
      }
      listenLabel="Listen to the Song"
    />
  );
}
