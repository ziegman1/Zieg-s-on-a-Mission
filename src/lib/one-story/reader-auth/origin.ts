import "server-only";

import {
  getConfiguredOneStoryPublicOrigin,
  getZoamPublicOrigin,
} from "@/lib/one-story/site";

function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

/** Origins allowed to call reader auth state-changing APIs (CSRF / cross-site POST defense). */
export function getTrustedReaderAuthOrigins(): string[] {
  const origins = new Set<string>();
  const oneStory = getConfiguredOneStoryPublicOrigin();
  if (oneStory) origins.add(oneStory);
  // Reader pages also exist under ZOAM `/one-story/*` before/alongside standalone hosting.
  try {
    origins.add(stripTrailingSlash(getZoamPublicOrigin()));
  } catch {
    /* ignore */
  }
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }
  return [...origins];
}

function originFromHeader(value: string | null): string | null {
  if (!value) return null;
  try {
    return stripTrailingSlash(new URL(value).origin);
  } catch {
    return null;
  }
}

/**
 * Fail closed: state-changing reader auth requests must come from a trusted origin.
 * Prefers `Origin`; falls back to `Referer` origin. In unit tests, missing headers are allowed
 * when NODE_ENV=test so service-level tests need not fabricate fetch headers.
 */
export function isTrustedReaderAuthRequest(req: Request): boolean {
  const trusted = new Set(getTrustedReaderAuthOrigins());
  const origin = originFromHeader(req.headers.get("origin"));
  if (origin) return trusted.has(origin);

  const refererOrigin = originFromHeader(req.headers.get("referer"));
  if (refererOrigin) return trusted.has(refererOrigin);

  if (process.env.NODE_ENV === "test") return true;
  return false;
}
