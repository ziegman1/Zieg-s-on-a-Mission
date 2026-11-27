import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { listAllPublishedDayNumbers, listPublishedParts } from "@/lib/one-story/db";
import {
  getOneStorySiteBase,
  getZoamSiteBase,
  resolveSeoSurfaceFromHost,
} from "@/lib/one-story/seo-surface";
import {
  absoluteOneStoryCanonicalDayUrl,
  absoluteOneStoryCanonicalEngagingUrl,
  absoluteOneStoryCanonicalExploreUrl,
  absoluteOneStoryCanonicalHomeUrl,
  absoluteOneStoryCanonicalPartUrl,
  getOneStorySeoOrigin,
} from "@/lib/one-story/site";

async function oneStoryPublicationEntries(): Promise<MetadataRoute.Sitemap> {
  const oneStorySeoOrigin = getOneStorySeoOrigin();
  const oneStoryHome = absoluteOneStoryCanonicalHomeUrl();
  const exploreUrl = absoluteOneStoryCanonicalExploreUrl();
  const engagingUrl = absoluteOneStoryCanonicalEngagingUrl();
  const aboutUrl = oneStorySeoOrigin
    ? `${oneStorySeoOrigin}/about`
    : `${getZoamSiteBase()}/one-story/about`;

  const staticEntries: MetadataRoute.Sitemap = [
    { url: oneStoryHome, changeFrequency: "weekly", priority: 0.9 },
    { url: exploreUrl, changeFrequency: "weekly", priority: 0.85 },
    { url: engagingUrl, changeFrequency: "monthly", priority: 0.55 },
    { url: aboutUrl, changeFrequency: "monthly", priority: 0.5 },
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
    return [...staticEntries, ...partEntries, ...dayEntries];
  } catch {
    return staticEntries;
  }
}

/**
 * Host-specific sitemap:
 * - ONE STORY host → publication URLs only
 * - ZOAM host → storefront URLs + (when SEO active) independent ONE STORY canonicals
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headerStore = await headers();
  const host =
    headerStore.get("x-one-story-host") ??
    headerStore.get("host")?.split(",")[0]?.trim() ??
    null;
  const surface = resolveSeoSurfaceFromHost(host);

  if (surface === "one-story") {
    // Prefer short-path absolute URLs on the publication origin.
    const base = getOneStorySiteBase();
    const entries = await oneStoryPublicationEntries();
    return entries.map((entry) => {
      try {
        const url = new URL(entry.url);
        // Normalize any residual /one-story prefix if SEO origin was unset.
        if (url.pathname.startsWith("/one-story")) {
          url.pathname = url.pathname.slice("/one-story".length) || "/";
          return { ...entry, url: `${base}${url.pathname}${url.search}` };
        }
        return entry;
      } catch {
        return entry;
      }
    });
  }

  const zoamBase = getZoamSiteBase();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${zoamBase}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${zoamBase}/blog`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${zoamBase}/our-mission`, changeFrequency: "monthly", priority: 0.7 },
  ];

  const oneStoryEntries = await oneStoryPublicationEntries();
  return [...staticRoutes, ...oneStoryEntries];
}
