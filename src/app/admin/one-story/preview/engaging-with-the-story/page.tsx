import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryEngageGuide } from "@/components/one-story/one-story-engage-guide";
import { ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES } from "@/lib/one-story/nav-routes";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Engaging with the Story preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

export default async function OneStoryEngageGuidePreviewPage() {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  return (
    <OneStoryEngageGuide
      mode="preview"
      homeHref={ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.home}
      exploreHref={ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.explore}
    />
  );
}
