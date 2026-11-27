import "server-only";

import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import { isOneStoryOwnerTestingEnabled } from "@/lib/one-story/owner-testing/config";
import {
  getOneStoryPathPrefix,
  oneStoryAccountHref,
  oneStoryJourneyHref,
  type OneStorySurface,
} from "@/lib/one-story/site";

/**
 * Safe internal destinations after passwordless confirmation.
 * Never accepts absolute URLs or protocol-relative paths (open-redirect safe).
 */
export function sanitizeOneStoryInternalNextPath(
  candidate: string | null | undefined,
  surface: OneStorySurface,
): string | null {
  if (!candidate) return null;
  const raw = candidate.trim();
  if (!raw.startsWith("/")) return null;
  if (raw.startsWith("//") || raw.includes("://")) return null;
  if (raw.includes("\\") || raw.includes("@")) return null;
  // Disallow escaping the ONE STORY prefix for embedded/zoam surfaces.
  const prefix = getOneStoryPathPrefix(surface);
  if (surface === "standalone") {
    // Standalone public paths are root-relative (/account, /owner-testing, …).
    if (raw.startsWith("/api") || raw.startsWith("/admin")) return null;
    return raw.split("?")[0] || null;
  }
  if (!raw.startsWith(prefix)) return null;
  return raw.split("?")[0] || null;
}

/**
 * Default post-auth landing:
 * - Owner-testing window → owner-testing hub (restricted lab)
 * - Journey enabled → MY JOURNEY
 * - Otherwise → MY ACCOUNT (always available when auth is on)
 */
export function defaultOneStoryPostAuthHref(surface: OneStorySurface): string {
  if (isOneStoryOwnerTestingEnabled()) {
    return `${getOneStoryPathPrefix(surface)}/owner-testing`;
  }
  if (isOneStoryJourneyEnabled()) {
    return oneStoryJourneyHref(surface);
  }
  return oneStoryAccountHref(surface);
}

export function resolveOneStoryPostAuthHref(
  surface: OneStorySurface,
  nextParam?: string | null,
): string {
  return (
    sanitizeOneStoryInternalNextPath(nextParam, surface) ??
    defaultOneStoryPostAuthHref(surface)
  );
}
