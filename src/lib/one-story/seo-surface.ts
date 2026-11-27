import { LEGAL_CONFIG } from "@/data/legal-config";
import {
  getConfiguredOneStoryPublicOrigin,
  getOneStorySeoOrigin,
  getZoamPublicOrigin,
  isTrustedOneStoryHost,
} from "@/lib/one-story/site";

export type SeoSurface = "zoam" | "one-story";

/** Resolve which public surface is answering robots/sitemap for this Host. */
export function resolveSeoSurfaceFromHost(host: string | null | undefined): SeoSurface {
  return isTrustedOneStoryHost(host) ? "one-story" : "zoam";
}

export function getZoamSiteBase(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    LEGAL_CONFIG.siteUrl
  ).replace(/\/$/, "");
}

/** Public origin used for ONE STORY sitemap/robots Host when on the publication domain. */
export function getOneStorySiteBase(): string {
  return (
    getOneStorySeoOrigin() ??
    getConfiguredOneStoryPublicOrigin() ??
    getZoamPublicOrigin()
  ).replace(/\/$/, "");
}

export type RobotsPlan = {
  host: string;
  sitemap: string;
  disallow: string[];
};

/** Host-specific robots plan (deny-by-default extras stay on both surfaces). */
export function buildRobotsPlan(surface: SeoSurface): RobotsPlan {
  const sharedDisallow = [
    "/admin/",
    "/api/",
    "/community/login",
    "/community/join",
    "/cart",
    "/checkout",
  ];

  if (surface === "one-story") {
    const base = getOneStorySiteBase();
    return {
      host: base.replace(/^https?:\/\//, ""),
      sitemap: `${base}/sitemap.xml`,
      disallow: [
        ...sharedDisallow,
        // Short-tree publication host: keep ZOAM-shaped leftovers out of indexes.
        "/one-story/",
        "/one-story",
        "/community/",
        "/community",
        "/merch",
        "/shop",
        "/give",
      ],
    };
  }

  const zoamBase = getZoamSiteBase();
  const disallow = [...sharedDisallow];
  if (getOneStorySeoOrigin()) {
    disallow.push("/one-story/", "/one-story");
  }
  return {
    host: zoamBase.replace(/^https?:\/\//, ""),
    sitemap: `${zoamBase}/sitemap.xml`,
    disallow,
  };
}
