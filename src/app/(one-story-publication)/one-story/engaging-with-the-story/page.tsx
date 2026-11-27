import type { Metadata } from "next";
import { OneStoryEngageGuide } from "@/components/one-story/one-story-engage-guide";
import { ONE_STORY_ENGAGE_GUIDE } from "@/lib/one-story/engaging-with-the-story";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  absoluteOneStoryCanonicalEngagingUrl,
  oneStoryExploreHref,
  oneStoryHomePath,
} from "@/lib/one-story/site";

export async function generateMetadata(): Promise<Metadata> {
  const canonical = absoluteOneStoryCanonicalEngagingUrl();
  const guide = ONE_STORY_ENGAGE_GUIDE;
  return {
    title: guide.metaTitle.replace(" | ONE STORY", ""),
    description: guide.metaDescription,
    alternates: { canonical },
    openGraph: {
      title: guide.metaTitle,
      description: guide.metaDescription,
      url: canonical,
      siteName: "ONE STORY",
      type: "website",
    },
  };
}

export default async function OneStoryEngagingWithTheStoryPage() {
  const surface = await getOneStoryRequestSurface();

  return (
    <OneStoryEngageGuide
      mode="public"
      homeHref={oneStoryHomePath(surface)}
      exploreHref={oneStoryExploreHref(surface)}
    />
  );
}
