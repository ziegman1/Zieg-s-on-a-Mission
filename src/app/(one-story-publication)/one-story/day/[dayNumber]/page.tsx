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
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isOneStoryJournalEnabled } from "@/lib/one-story/journal/config";
import { getJournalEntryForReader } from "@/lib/one-story/journal/service";
import { isDevotionBookmarked } from "@/lib/one-story/journey/bookmarks";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import {
  getProgressForDevotion,
  recordDevotionOpened,
} from "@/lib/one-story/journey/progress";
import {
  oneStoryNavRoutesForSurface,
  buildOneStoryPartHref,
} from "@/lib/one-story/nav-routes";
import {
  absoluteOneStoryCanonicalDayUrl,
  oneStoryDayHref,
  oneStoryPrivacyHref,
  oneStorySignInHref,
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

  let myResponse: {
    devotionId: string;
    mode: "editor" | "guest";
    signInHref: string;
    privacyHref: string;
    initialEntry: Awaited<ReturnType<typeof getJournalEntryForReader>>;
    needsJournalConsent?: boolean;
    needsAgeEligibility?: boolean;
  } | null = null;

  let personal: {
    devotionId: string;
    completed: boolean;
    bookmarked: boolean;
    mode: "editor" | "guest";
    signInHref: string;
  } | null = null;

  const authOn = isOneStoryReaderAuthEnabled();
  const reader = authOn ? await getAuthorizedOneStoryReader() : null;

  // Public: hide personal UI entirely while flags are off (prelaunch unchanged).
  if (isOneStoryJournalEnabled() && authOn) {
    if (reader) {
      const entry = await getJournalEntryForReader({
        readerId: reader.id,
        devotionId: devotion.id,
      });
      myResponse = {
        devotionId: devotion.id,
        mode: "editor",
        signInHref: oneStorySignInHref(surface),
        privacyHref: oneStoryPrivacyHref(surface),
        initialEntry: entry,
        needsJournalConsent: !reader.hasActiveJournalConsent,
        needsAgeEligibility: !reader.ageConfirmedAt,
      };
    } else {
      myResponse = {
        devotionId: devotion.id,
        mode: "guest",
        signInHref: oneStorySignInHref(surface),
        privacyHref: oneStoryPrivacyHref(surface),
        initialEntry: null,
      };
    }
  }

  if (isOneStoryJourneyEnabled() && authOn) {
    if (reader) {
      await recordDevotionOpened({
        readerId: reader.id,
        devotionId: devotion.id,
      }).catch(() => undefined);
      const [progress, bookmarked] = await Promise.all([
        getProgressForDevotion({ readerId: reader.id, devotionId: devotion.id }),
        isDevotionBookmarked({ readerId: reader.id, devotionId: devotion.id }),
      ]);
      personal = {
        devotionId: devotion.id,
        completed: Boolean(progress?.completed),
        bookmarked,
        mode: "editor",
        signInHref: oneStorySignInHref(surface),
      };
    } else {
      personal = {
        devotionId: devotion.id,
        completed: false,
        bookmarked: false,
        mode: "guest",
        signInHref: oneStorySignInHref(surface),
      };
    }
  }

  const routes = oneStoryNavRoutesForSurface(surface);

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
      dayBase={routes.dayBase}
      partBase={routes.partBase}
      homeHref={routes.home}
      exploreHref={routes.explore}
      engagingHref={routes.engaging}
      listenHref={
        hasMusic && part
          ? `${buildOneStoryPartHref(routes.partBase, part.slug)}#music`
          : null
      }
      listenLabel="Listen to the Song"
      myResponse={myResponse}
      personal={personal}
      surface={surface}
    />
  );
}
