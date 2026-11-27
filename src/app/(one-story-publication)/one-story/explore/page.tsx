import type { Metadata } from "next";
import { connection } from "next/server";
import { OneStoryExploreCatalog } from "@/components/one-story/one-story-explore-catalog";
import { listPublishedParts } from "@/lib/one-story/db";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  absoluteOneStoryCanonicalExploreUrl,
} from "@/lib/one-story/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const canonical = absoluteOneStoryCanonicalExploreUrl();
  return {
    title: "Explore the Story",
    description:
      "Journey through the biblical narrative of ONE STORY, one part and one day at a time.",
    alternates: { canonical },
    openGraph: {
      title: "Explore the Story | ONE STORY",
      description:
        "One unfolding story. From eternity to eternity. Journey through Scripture, one part and one day at a time.",
      url: canonical,
      siteName: "ONE STORY",
    },
  };
}

export default async function OneStoryExplorePage() {
  await connection();
  const surface = await getOneStoryRequestSurface();

  let parts: Awaited<ReturnType<typeof listPublishedParts>> = [];
  try {
    parts = await listPublishedParts();
  } catch {
    parts = [];
  }

  const mediaByPartId: Record<string, OneStoryPartMediaView> = {};
  await Promise.all(
    parts.map(async (p) => {
      mediaByPartId[p.id] = await resolveOneStoryPartMedia(p);
    }),
  );

  return (
    <OneStoryExploreCatalog
      parts={parts.map((p) => ({
        ...p,
        catalogDevotionCount: p.publishedDevotionCount ?? p.devotionCount ?? 0,
      }))}
      mode="public"
      surface={surface}
      mediaByPartId={mediaByPartId}
    />
  );
}
