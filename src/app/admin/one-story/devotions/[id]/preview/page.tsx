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
import { formatDayNumber } from "@/lib/one-story/day-url";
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
  const [prevDev, nextDev] = await Promise.all([
    prev ? getDevotionByDayForAdmin(prev) : null,
    next ? getDevotionByDayForAdmin(next) : null,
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
      dayHref={(d) => `/admin/one-story/preview/day/${formatDayNumber(d)}`}
      partHref={(slug) => `/admin/one-story/preview/parts/${slug}`}
      homeHref="/admin/one-story/preview"
      editHref={`/admin/one-story/devotions/${devotion.id}`}
      statusLabel={devotion.status}
    />
  );
}
