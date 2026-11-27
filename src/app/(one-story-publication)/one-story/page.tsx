import type { Metadata } from "next";
import {
  getFirstPublishedDevotion,
  listPublishedDevotionsForPart,
  listPublishedParts,
} from "@/lib/one-story/db";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";
import {
  absoluteOneStoryCanonicalHomeUrl,
  oneStoryDayHref,
} from "@/lib/one-story/site";
import { OneStoryLanding } from "@/components/one-story/one-story-landing";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "ONE STORY",
    description:
      "A biblical journey through Scripture — original music and daily devotionals exploring the one unfolding story of God.",
    alternates: { canonical: absoluteOneStoryCanonicalHomeUrl() },
    openGraph: {
      title: "ONE STORY",
      description:
        "Before our story began, His already was. A journey through Scripture — one day at a time.",
      url: absoluteOneStoryCanonicalHomeUrl(),
      siteName: "ONE STORY",
    },
  };
}

export default async function OneStoryLandingPage() {
  const surface = await getOneStoryRequestSurface();
  let parts: Awaited<ReturnType<typeof listPublishedParts>> = [];
  let first = null as Awaited<ReturnType<typeof getFirstPublishedDevotion>>;
  const daysByPartId: Record<
    string,
    { id: string; dayNumber: number; title: string }[]
  > = {};
  const mediaByPartId: Record<string, OneStoryPartMediaView> = {};

  try {
    parts = await listPublishedParts();
    first = await getFirstPublishedDevotion();
    await Promise.all(
      parts.map(async (p) => {
        daysByPartId[p.id] = await listPublishedDevotionsForPart(p.id);
        mediaByPartId[p.id] = await resolveOneStoryPartMedia(p);
      }),
    );
  } catch {
    // Tables may be unavailable in some environments.
  }

  return (
    <OneStoryLanding
      parts={parts}
      beginHref={first ? oneStoryDayHref(first.dayNumber, surface) : null}
      daysByPartId={daysByPartId}
      mediaByPartId={mediaByPartId}
      mode="public"
      surface={surface}
    />
  );
}
