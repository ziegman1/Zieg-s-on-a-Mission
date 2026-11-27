import type { MetadataRoute } from "next";
import { LEGAL_CONFIG } from "@/data/legal-config";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { listAllPublishedDayNumbers, listPublishedParts } from "@/lib/one-story/db";
import {
  absoluteOneStoryCanonicalDayUrl,
  absoluteOneStoryCanonicalHomeUrl,
  absoluteOneStoryCanonicalPartUrl,
  getOneStorySeoOrigin,
} from "@/lib/one-story/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const zoamBase = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || LEGAL_CONFIG.siteUrl).replace(
    /\/$/,
    "",
  );
  const oneStorySeoOrigin = getOneStorySeoOrigin();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${zoamBase}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${zoamBase}/blog`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${zoamBase}/our-mission`, changeFrequency: "monthly", priority: 0.7 },
  ];

  // Prefer independent canonical URLs only when SEO metadata activation is on.
  const oneStoryHome = absoluteOneStoryCanonicalHomeUrl();
  const oneStoryStatic: MetadataRoute.Sitemap = [
    { url: oneStoryHome, changeFrequency: "weekly", priority: 0.9 },
    {
      url: oneStorySeoOrigin
        ? `${oneStorySeoOrigin}/about`
        : `${zoamBase}/one-story/about`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  try {
    const [parts, days] = await Promise.all([
      listPublishedParts(),
      listAllPublishedDayNumbers(),
    ]);
    const partEntries: MetadataRoute.Sitemap = parts.map((p) => ({
      url: absoluteOneStoryCanonicalPartUrl(p.slug),
      lastModified: p.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));
    const dayEntries: MetadataRoute.Sitemap = days.map((d) => ({
      url: absoluteOneStoryCanonicalDayUrl(d),
      changeFrequency: "monthly",
      priority: 0.75,
    }));
    return [...staticRoutes, ...oneStoryStatic, ...partEntries, ...dayEntries];
  } catch {
    return [...staticRoutes, ...oneStoryStatic];
  }
}
