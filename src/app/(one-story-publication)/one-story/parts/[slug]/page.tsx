import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { OneStoryPartView } from "@/components/one-story/one-story-part-view";
import {
  getPartBySlug,
  listPublishedDevotionsForPart,
} from "@/lib/one-story/db";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import { oneStoryCoverMediaPath } from "@/lib/one-story/storage-paths";
import {
  absoluteOneStoryCanonicalPartUrl,
  oneStoryDayHref,
} from "@/lib/one-story/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const part = await getPartBySlug(slug);
    if (!part || part.status !== "PUBLISHED") {
      return { title: "Part not found", robots: { index: false, follow: false } };
    }
    const ogImage = part.coverImagePath
      ? oneStoryCoverMediaPath(part.id)
      : part.coverImageUrl;
    const canonical = absoluteOneStoryCanonicalPartUrl(part.slug);
    return {
      title: `Part ${part.partNumber}: ${part.title}`,
      description:
        part.description ||
        part.introduction.slice(0, 160) ||
        `ONE STORY Part ${part.partNumber}`,
      alternates: { canonical },
      openGraph: {
        title: `Part ${part.partNumber}: ${part.title}`,
        description: part.description || undefined,
        url: canonical,
        siteName: "ONE STORY",
        images: ogImage ? [{ url: ogImage }] : undefined,
      },
    };
  } catch {
    return { title: "ONE STORY", robots: { index: false } };
  }
}

export default async function OneStoryPartPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const surface = await getOneStoryRequestSurface();
  const { slug } = await params;
  const part = await getPartBySlug(slug).catch(() => null);
  if (!part || part.status !== "PUBLISHED") notFound();

  const [days, media] = await Promise.all([
    listPublishedDevotionsForPart(part.id),
    resolveOneStoryPartMedia(part),
  ]);
  const beginHref = days[0] ? oneStoryDayHref(days[0].dayNumber, surface) : null;

  return (
    <OneStoryPartView
      part={part}
      days={days}
      beginHref={beginHref}
      mode="public"
      surface={surface}
      media={media}
    />
  );
}
