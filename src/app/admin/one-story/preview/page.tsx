import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryLanding } from "@/components/one-story/one-story-landing";
import {
  getFirstDevotionForAdmin,
  listDevotionsForAdmin,
  listPartsForAdmin,
} from "@/lib/one-story/db";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "ONE STORY preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

export default async function OneStoryLandingPreviewPage() {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const [parts, first, allDays] = await Promise.all([
    listPartsForAdmin(),
    getFirstDevotionForAdmin(),
    listDevotionsForAdmin(),
  ]);

  const daysByPartId: Record<string, { id: string; dayNumber: number; title: string }[]> = {};
  for (const d of allDays) {
    (daysByPartId[d.partId] ??= []).push({
      id: d.id,
      dayNumber: d.dayNumber,
      title: d.title,
    });
  }

  const mediaByPartId: Record<string, OneStoryPartMediaView> = {};
  await Promise.all(
    parts.map(async (p) => {
      mediaByPartId[p.id] = await resolveOneStoryPartMedia(p);
    }),
  );

  return (
    <>
      <OneStoryLanding
        parts={parts}
        beginHref={
          first
            ? `/admin/one-story/preview/day/${formatDayNumber(first.dayNumber)}`
            : null
        }
        mode="preview"
        partBase="/admin/one-story/preview/parts"
        dayBase="/admin/one-story/preview/day"
        daysByPartId={daysByPartId}
        mediaByPartId={mediaByPartId}
      />
      <p
        style={{
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
          fontSize: "0.9rem",
          padding: "1rem",
        }}
      >
        <a href="/admin/one-story/preview/journey">MY JOURNEY preview</a>
        {" · "}
        <a href="/admin/one-story/preview/account">MY ACCOUNT preview</a>
        {" · "}
        <a href="/admin/one-story/preview/subscribe">Subscribe preview</a>
        {" · "}
        <a href="/admin/one-story/preview/subscription-management">
          Subscription management preview
        </a>
        {" · "}
        <a href="/admin/one-story/preview/delivery">Delivery preview</a>
        {" · "}
        <a href="/admin/one-story/preview/email">Email design preview</a>
        {" · "}
        <a href="/admin/one-story/preview/explore">Explore the Story preview</a>
        {" · "}
        <a href="/admin/one-story/preview/engaging-with-the-story">
          Engaging with the Story preview
        </a>
      </p>
    </>
  );
}
