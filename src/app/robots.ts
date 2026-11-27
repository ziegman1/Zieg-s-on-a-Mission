import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import {
  buildRobotsPlan,
  resolveSeoSurfaceFromHost,
} from "@/lib/one-story/seo-surface";

/**
 * Host-specific robots:
 * - ONE STORY publication host → independent Host + sitemap
 * - ZOAM host → storefront Host + sitemap (disallows /one-story when SEO cutover is on)
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerStore = await headers();
  const host =
    headerStore.get("x-one-story-host") ??
    headerStore.get("host")?.split(",")[0]?.trim() ??
    null;
  const surface = resolveSeoSurfaceFromHost(host);
  const plan = buildRobotsPlan(surface);

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: plan.disallow,
      },
    ],
    sitemap: plan.sitemap,
    host: plan.host,
  };
}
