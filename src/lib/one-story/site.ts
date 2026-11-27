import { LEGAL_CONFIG } from "@/data/legal-config";
import { formatDayNumber } from "@/lib/one-story/day-url";

/**
 * ONE STORY public origin / host helpers.
 * Never trust arbitrary Host headers for canonical URLs, auth links, or redirects —
 * only hosts listed in ONE_STORY_PUBLIC_HOSTS (plus local loopback aliases when configured).
 */

export type OneStorySurface = "zoam" | "standalone";

export const ONE_STORY_SURFACE_HEADER = "x-one-story-surface";
export const ONE_STORY_HOST_HEADER = "x-one-story-host";

const LOCAL_LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

function normalizeHost(host: string | null | undefined): string | null {
  if (!host) return null;
  const bare = host.split(",")[0]?.trim().toLowerCase();
  if (!bare) return null;
  return bare.replace(/:\d+$/, "");
}

/** ZOAM public site origin (storefront). */
export function getZoamPublicOrigin(): string {
  const fromEnv =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim() ||
    LEGAL_CONFIG.siteUrl;
  try {
    return stripTrailingSlash(new URL(fromEnv).origin);
  } catch {
    return stripTrailingSlash(LEGAL_CONFIG.siteUrl);
  }
}

/**
 * Configured independent ONE STORY origin, or null when unset/invalid.
 * Example: https://www.example-one-story.org
 */
export function getConfiguredOneStoryPublicOrigin(): string | null {
  const raw = process.env.ONE_STORY_PUBLIC_ORIGIN?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    // Disallow wildcards / credentials
    if (url.username || url.password) return null;
    return stripTrailingSlash(url.origin);
  } catch {
    return null;
  }
}

/** Hostnames explicitly trusted for the ONE STORY publication surface. */
export function getTrustedOneStoryHosts(): string[] {
  const hosts = new Set<string>();
  const configured = getConfiguredOneStoryPublicOrigin();
  if (configured) {
    try {
      hosts.add(new URL(configured).hostname.toLowerCase());
    } catch {
      /* ignore */
    }
  }
  const list = process.env.ONE_STORY_PUBLIC_HOSTS?.trim();
  if (list) {
    for (const part of list.split(",")) {
      const h = normalizeHost(part);
      if (h) hosts.add(h);
    }
  }
  return [...hosts];
}

export function isTrustedOneStoryHost(host: string | null | undefined): boolean {
  const normalized = normalizeHost(host);
  if (!normalized) return false;
  const trusted = getTrustedOneStoryHosts();
  if (trusted.includes(normalized)) return true;
  // Local alias: only when explicitly listed (e.g. one-story.localhost) or
  // ONE_STORY_DEV_HOST_ROUTING=1 with a localhost host matching *.localhost pattern in trusted list.
  if (LOCAL_LOOPBACK.has(normalized)) {
    return trusted.some((t) => LOCAL_LOOPBACK.has(t));
  }
  return false;
}

/**
 * When true, ZOAM `/one-story/*` may 308 to the configured independent origin.
 * Requires ONE_STORY_PUBLIC_ORIGIN. Default off — never redirect to an unconfigured domain.
 */
export function oneStoryCanonicalRedirectsEnabled(): boolean {
  if (process.env.ONE_STORY_CANONICAL_REDIRECTS?.trim() !== "1") return false;
  return getConfiguredOneStoryPublicOrigin() != null;
}

/**
 * When true, public canonical tags / sitemap / robots prefer the independent origin.
 * Separate from host isolation so ORIGIN+HOSTS can be set for www→apex and routing
 * without prematurely changing ZOAM SEO or share canonicals.
 *
 * Enabling redirects also implies metadata (destination must match canonicals).
 */
export function oneStoryCanonicalMetadataEnabled(): boolean {
  if (oneStoryCanonicalRedirectsEnabled()) return true;
  if (process.env.ONE_STORY_CANONICAL_METADATA?.trim() !== "1") return false;
  return getConfiguredOneStoryPublicOrigin() != null;
}

/** Independent origin for SEO/share canonicals only when metadata activation is on. */
export function getOneStorySeoOrigin(): string | null {
  if (!oneStoryCanonicalMetadataEnabled()) return null;
  return getConfiguredOneStoryPublicOrigin();
}

/**
 * ONE STORY prefers apex canonical (https://onestoryjourney.com).
 * If the request host is www.<canonical-host>, return the apex redirect URL.
 * Does not affect ZOAM's apex→www behavior.
 */
export function buildOneStoryWwwToApexRedirectUrl(
  requestUrl: URL,
  hostHeader: string | null | undefined,
): URL | null {
  const origin = getConfiguredOneStoryPublicOrigin();
  if (!origin) return null;

  let canonicalHost: string;
  try {
    canonicalHost = new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }

  // Only redirect www → apex when the configured origin is the apex host.
  if (canonicalHost.startsWith("www.")) return null;

  const requestHost = normalizeHost(hostHeader);
  if (!requestHost) return null;
  if (requestHost !== `www.${canonicalHost}`) return null;

  const target = new URL(requestUrl.toString());
  try {
    const o = new URL(origin);
    target.protocol = o.protocol;
    target.host = o.host;
  } catch {
    return null;
  }
  return target;
}

/**
 * Base origin for ONE STORY absolute URLs when building non-SEO links.
 * Prefer the configured independent origin; otherwise the ZOAM site origin.
 */
export function getOneStoryCanonicalOrigin(): string {
  return getConfiguredOneStoryPublicOrigin() ?? getZoamPublicOrigin();
}

/**
 * Public path prefix for links:
 * - standalone domain (or forced): "" (routes at /day/001)
 * - ZOAM domain: "/one-story"
 */
export function getOneStoryPathPrefix(surface: OneStorySurface): string {
  return surface === "standalone" ? "" : "/one-story";
}

export function oneStoryHomePath(surface: OneStorySurface = "zoam"): string {
  return surface === "standalone" ? "/" : "/one-story";
}

export function oneStoryDayHref(
  dayNumber: number,
  surface: OneStorySurface = "zoam",
): string {
  return `${getOneStoryPathPrefix(surface)}/day/${formatDayNumber(dayNumber)}`;
}

export function oneStoryPartHref(
  slug: string,
  surface: OneStorySurface = "zoam",
): string {
  return `${getOneStoryPathPrefix(surface)}/parts/${encodeURIComponent(slug)}`;
}

export function oneStoryExploreHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/explore`;
}

export function oneStoryAboutHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/about`;
}

export function oneStoryEngagingHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/engaging-with-the-story`;
}

export function oneStoryPrivacyHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/privacy`;
}

export function oneStorySubscribeHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/subscribe`;
}

export function oneStorySubscribeCheckEmailHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/subscribe/check-email`;
}

export function oneStorySubscribeConfirmHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/subscribe/confirm`;
}

export function oneStorySubscribeManageHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/subscribe/manage`;
}

export function oneStoryUnsubscribeHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/unsubscribe`;
}

export function oneStorySignInHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/sign-in`;
}

export function oneStoryJourneyHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/journey`;
}

export function oneStoryAccountHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/account`;
}

/** Absolute canonical URL for a public devotion (always published path shape). */
export function absoluteOneStoryCanonicalDayUrl(dayNumber: number): string {
  const origin = getOneStorySeoOrigin();
  if (origin) {
    return `${origin}/day/${formatDayNumber(dayNumber)}`;
  }
  return `${getZoamPublicOrigin()}/one-story/day/${formatDayNumber(dayNumber)}`;
}

export function absoluteOneStoryCanonicalPartUrl(slug: string): string {
  const origin = getOneStorySeoOrigin();
  if (origin) {
    return `${origin}/parts/${encodeURIComponent(slug)}`;
  }
  return `${getZoamPublicOrigin()}/one-story/parts/${encodeURIComponent(slug)}`;
}

export function absoluteOneStoryCanonicalHomeUrl(): string {
  const origin = getOneStorySeoOrigin();
  if (origin) return `${origin}/`;
  return `${getZoamPublicOrigin()}/one-story`;
}

export function absoluteOneStoryCanonicalExploreUrl(): string {
  const origin = getOneStorySeoOrigin();
  if (origin) return `${origin}/explore`;
  return `${getZoamPublicOrigin()}/one-story/explore`;
}

export function absoluteOneStoryCanonicalEngagingUrl(): string {
  const origin = getOneStorySeoOrigin();
  if (origin) return `${origin}/engaging-with-the-story`;
  return `${getZoamPublicOrigin()}/one-story/engaging-with-the-story`;
}

/**
 * Default branded Open Graph image URL when the owner provides one.
 * Empty / unset → no invented placeholder; pages omit og:image until configured.
 */
export function getOneStoryDefaultOgImageUrl(): string | null {
  const raw = process.env.ONE_STORY_DEFAULT_OG_IMAGE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Normalize a request pathname for allowlist checks.
 * Rejects traversal / null-byte forms; deny-by-default on decode failure.
 */
export function normalizeOneStoryStandalonePathname(pathname: string): string | null {
  if (!pathname || typeof pathname !== "string") return null;
  if (pathname.includes("\0")) return null;
  let decoded = pathname;
  try {
    // Decode once; reject if still encoded traversal remains ambiguous.
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  if (decoded.includes("..")) return null;
  // Collapse duplicate slashes and ensure leading slash
  const collapsed = `/${decoded.split("/").filter(Boolean).join("/")}`;
  return collapsed === "/" ? "/" : collapsed.replace(/\/+$/, "") || "/";
}

/**
 * Paths allowed on the ONE STORY publication host (after normalization).
 * Everything else returns 404 — including admin, commerce, and Mission Hub.
 * Deny-by-default: only explicit publication paths and ONE STORY media APIs.
 */
export function isAllowedOneStoryStandalonePath(pathname: string): boolean {
  const normalized = normalizeOneStoryStandalonePathname(pathname);
  if (!normalized) return false;
  if (normalized === "/") return true;

  const allowedExact = new Set([
    "/explore",
    "/about",
    "/engaging-with-the-story",
    "/privacy",
    "/subscribe",
    "/subscribe/check-email",
    "/subscribe/confirm",
    "/subscribe/manage",
    "/unsubscribe",
    "/sign-in",
    "/sign-in/check-email",
    "/sign-in/verify",
    "/account",
    "/account/verify-email",
    "/journey",
    "/journey/journal",
    "/owner-testing",
    "/robots.txt",
    "/sitemap.xml",
    "/favicon.ico",
    "/icon.png",
    "/apple-touch-icon.png",
    "/og-image.jpg",
    "/one-story",
  ]);
  if (allowedExact.has(normalized)) return true;

  if (/^\/day\/[^/]+$/.test(normalized)) return true;
  if (/^\/parts\/[^/]+$/.test(normalized)) return true;
  if (/^\/owner-testing\/day\/[^/]+$/.test(normalized)) return true;

  // Internal app paths after rewrite (ZOAM-shaped short-tree under /one-story).
  if (normalized.startsWith("/one-story/")) {
    const rest = normalized.slice("/one-story".length);
    if (
      rest === "/explore" ||
      rest === "/about" ||
      rest === "/engaging-with-the-story" ||
      rest === "/privacy" ||
      rest === "/subscribe" ||
      rest === "/subscribe/check-email" ||
      rest === "/subscribe/confirm" ||
      rest === "/subscribe/manage" ||
      rest === "/unsubscribe"
    ) {
      return true;
    }
    if (rest === "/sign-in" || rest === "/sign-in/check-email" || rest === "/sign-in/verify") {
      return true;
    }
    if (
      rest === "/account" ||
      rest === "/account/verify-email" ||
      rest === "/journey" ||
      rest === "/journey/journal" ||
      rest === "/owner-testing"
    ) {
      return true;
    }
    if (/^\/day\/[^/]+$/.test(rest)) return true;
    if (/^\/parts\/[^/]+$/.test(rest)) return true;
    if (/^\/owner-testing\/day\/[^/]+$/.test(rest)) return true;
    return false;
  }

  // ONE STORY media/PDF + reader-auth APIs only (not /api/admin, /api/auth, commerce).
  if (normalized.startsWith("/api/one-story/")) return true;

  // Next.js internals
  if (normalized.startsWith("/_next/")) return true;

  return false;
}

/**
 * Map standalone short paths → internal `/one-story/...` routes.
 * Returns null when no rewrite is needed.
 */
export function mapStandalonePathToInternal(pathname: string): string | null {
  if (pathname === "/" || pathname === "") return "/one-story";
  if (pathname === "/explore") return "/one-story/explore";
  if (pathname === "/about") return "/one-story/about";
  if (pathname === "/engaging-with-the-story") {
    return "/one-story/engaging-with-the-story";
  }
  if (pathname === "/privacy") return "/one-story/privacy";
  if (pathname === "/subscribe") return "/one-story/subscribe";
  if (pathname === "/subscribe/check-email") return "/one-story/subscribe/check-email";
  if (pathname === "/subscribe/confirm") return "/one-story/subscribe/confirm";
  if (pathname === "/subscribe/manage") return "/one-story/subscribe/manage";
  if (pathname === "/unsubscribe") return "/one-story/unsubscribe";
  if (pathname === "/sign-in") return "/one-story/sign-in";
  if (pathname === "/sign-in/check-email") return "/one-story/sign-in/check-email";
  if (pathname === "/sign-in/verify") return "/one-story/sign-in/verify";
  if (pathname === "/account") return "/one-story/account";
  if (pathname === "/account/verify-email") return "/one-story/account/verify-email";
  if (pathname === "/journey") return "/one-story/journey";
  if (pathname === "/journey/journal") return "/one-story/journey/journal";
  if (pathname === "/owner-testing") return "/one-story/owner-testing";

  const day = pathname.match(/^\/day\/([^/]+)$/);
  if (day) return `/one-story/day/${day[1]}`;

  const part = pathname.match(/^\/parts\/([^/]+)$/);
  if (part) return `/one-story/parts/${part[1]}`;

  const ownerDay = pathname.match(/^\/owner-testing\/day\/([^/]+)$/);
  if (ownerDay) return `/one-story/owner-testing/day/${ownerDay[1]}`;

  return null;
}

/** Map ZOAM `/one-story/...` → standalone short path for canonical redirects. */
export function mapZoamOneStoryPathToStandalone(pathname: string): string | null {
  if (pathname === "/one-story" || pathname === "/one-story/") return "/";
  if (pathname.startsWith("/one-story/")) {
    const rest = pathname.slice("/one-story".length);
    return rest || "/";
  }
  return null;
}

export function resolveOneStorySurfaceFromHeaders(
  headerValue: string | null | undefined,
): OneStorySurface {
  return headerValue === "standalone" ? "standalone" : "zoam";
}
