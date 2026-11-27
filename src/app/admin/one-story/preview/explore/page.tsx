import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryExploreCatalog } from "@/components/one-story/one-story-explore-catalog";
import { listDevotionsForAdmin, listPartsForAdmin } from "@/lib/one-story/db";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Explore the Story preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Admin-only catalog preview using draft Part I + imported devotionals.
 * Uses the same catalog component as production; links stay inside preview routes.
 */
export default async function OneStoryExplorePreviewPage() {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const [parts, allDays] = await Promise.all([
    listPartsForAdmin(),
    listDevotionsForAdmin(),
  ]);

  const daysByPartId: Record<string, number> = {};
  for (const d of allDays) {
    daysByPartId[d.partId] = (daysByPartId[d.partId] ?? 0) + 1;
  }

  const mediaByPartId: Record<string, OneStoryPartMediaView> = {};
  await Promise.all(
    parts.map(async (p) => {
      mediaByPartId[p.id] = await resolveOneStoryPartMedia(p);
    }),
  );

  // Narrative order already from listPartsForAdmin (sortOrder, partNumber).
  const catalogParts = parts.map((p) => ({
    ...p,
    catalogDevotionCount: daysByPartId[p.id] ?? p.devotionCount ?? 0,
  }));

  return (
    <div className={oneStoryFontVariables}>
      <p
        className="os-sample-banner"
        style={{ textAlign: "center", margin: "0 0 0.5rem", padding: "0.75rem 1rem" }}
      >
        Admin Explore preview · draft parts and devotionals · same catalog components as
        production · not the public empty state
      </p>
      <p style={{ textAlign: "center", fontFamily: "system-ui,sans-serif", fontSize: "0.85rem" }}>
        <Link href="/admin/one-story/preview">Landing preview</Link>
        {" · "}
        <Link href="/admin/one-story/preview/email">Email preview</Link>
        {" · "}
        <Link href="/admin/one-story">Admin home</Link>
      </p>
      <OneStoryExploreCatalog
        parts={catalogParts}
        mode="preview"
        surface="zoam"
        partBase="/admin/one-story/preview/parts"
        homeHref="/admin/one-story/preview"
        mediaByPartId={mediaByPartId}
      />
    </div>
  );
}
