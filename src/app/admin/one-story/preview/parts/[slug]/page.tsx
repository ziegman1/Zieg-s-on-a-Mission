import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryPartView } from "@/components/one-story/one-story-part-view";
import { getPartBySlug, listDevotionsForAdmin } from "@/lib/one-story/db";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "ONE STORY part preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

export default async function OneStoryPartPreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { slug } = await params;
  const part = await getPartBySlug(slug);
  if (!part) notFound();

  const [days, media] = await Promise.all([
    listDevotionsForAdmin({ partId: part.id }),
    resolveOneStoryPartMedia(part),
  ]);
  const beginHref = days[0]
    ? `/admin/one-story/preview/day/${formatDayNumber(days[0].dayNumber)}`
    : null;

  return (
    <OneStoryPartView
      part={part}
      days={days}
      beginHref={beginHref}
      mode="preview"
      dayBase="/admin/one-story/preview/day"
      homeHref="/admin/one-story/preview"
      exploreHref="/admin/one-story/preview/explore"
      editHref="/admin/one-story/parts"
      media={media}
    />
  );
}
