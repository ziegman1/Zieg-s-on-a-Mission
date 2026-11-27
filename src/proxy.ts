import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  isValidVisitorKey,
  MISSION_HUB_VISITOR_COOKIE,
  visitorCookieOptions,
} from "@/lib/community/visitor-cookie";
import {
  buildWwwRedirectUrl,
  shouldRedirectApexToWww,
} from "@/lib/storefront/apex-www-redirect";
import {
  ONE_STORY_HOST_HEADER,
  ONE_STORY_SURFACE_HEADER,
  buildOneStoryWwwToApexRedirectUrl,
  getConfiguredOneStoryPublicOrigin,
  isAllowedOneStoryStandalonePath,
  isTrustedOneStoryHost,
  mapStandalonePathToInternal,
  mapZoamOneStoryPathToStandalone,
  oneStoryCanonicalRedirectsEnabled,
} from "@/lib/one-story/site";

function withHostCacheIsolation(response: NextResponse): NextResponse {
  // Prevent CDN/shared caches from mixing ZOAM and ONE STORY host responses
  // (especially robots.txt / sitemap.xml / publication HTML).
  const existingVary = response.headers.get("Vary");
  const varyParts = new Set(
    (existingVary ?? "")
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean),
  );
  varyParts.add("Host");
  response.headers.set("Vary", [...varyParts].join(", "));
  return response;
}

function withOneStoryHeaders(
  req: NextRequest,
  surface: "zoam" | "standalone",
  host: string | null,
  init?: { rewriteUrl?: URL },
): NextResponse {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(ONE_STORY_SURFACE_HEADER, surface);
  if (host) requestHeaders.set(ONE_STORY_HOST_HEADER, host);
  requestHeaders.set("x-pathname", req.nextUrl.pathname);

  if (init?.rewriteUrl) {
    return withHostCacheIsolation(
      NextResponse.rewrite(init.rewriteUrl, {
        request: { headers: requestHeaders },
      }),
    );
  }
  return withHostCacheIsolation(
    NextResponse.next({ request: { headers: requestHeaders } }),
  );
}

/**
 * Next.js proxy: apex→www, ONE STORY host isolation/rewrites, admin pathname header,
 * Mission Hub visitor cookie (no Prisma/auth).
 */
export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const hostHeader = req.headers.get("host");
  const host = hostHeader?.split(":")[0]?.toLowerCase() ?? null;

  if (shouldRedirectApexToWww(hostHeader, path)) {
    return NextResponse.redirect(buildWwwRedirectUrl(req.nextUrl), 307);
  }

  // ONE STORY: www → apex (canonical https://onestoryjourney.com), opposite of ZOAM apex→www.
  const oneStoryWwwRedirect = buildOneStoryWwwToApexRedirectUrl(req.nextUrl, hostHeader);
  if (oneStoryWwwRedirect) {
    return NextResponse.redirect(oneStoryWwwRedirect, 308);
  }

  // ——— ONE STORY independent host ———
  if (isTrustedOneStoryHost(hostHeader)) {
    // Deny-by-default publication allowlist (normalized; blocks traversal / privileged paths).
    if (!isAllowedOneStoryStandalonePath(path)) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const rewriteTarget = mapStandalonePathToInternal(path);
    if (rewriteTarget) {
      const url = req.nextUrl.clone();
      url.pathname = rewriteTarget;
      return withOneStoryHeaders(req, "standalone", host, { rewriteUrl: url });
    }

    return withOneStoryHeaders(req, "standalone", host);
  }

  // ——— ZOAM host: optional canonical redirect to independent origin ———
  if (
    oneStoryCanonicalRedirectsEnabled() &&
    (path === "/one-story" || path.startsWith("/one-story/"))
  ) {
    const origin = getConfiguredOneStoryPublicOrigin();
    const standalonePath = mapZoamOneStoryPathToStandalone(path);
    if (origin && standalonePath != null) {
      const target = new URL(standalonePath, `${origin}/`);
      target.search = req.nextUrl.search;
      return NextResponse.redirect(target, 308);
    }
  }

  // ——— Standard ZOAM / preview handling ———
  const isMissionHub = path === "/community" || path.startsWith("/community/");
  const isOneStoryZoam = path === "/one-story" || path.startsWith("/one-story/");
  const isSeoDocument = path === "/robots.txt" || path === "/sitemap.xml";
  const needsPathname = path.startsWith("/admin") || isMissionHub || isOneStoryZoam;

  let response: NextResponse;
  if (isOneStoryZoam) {
    response = withOneStoryHeaders(req, "zoam", host);
  } else if (needsPathname) {
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-pathname", path);
    response = NextResponse.next({ request: { headers: requestHeaders } });
  } else {
    response = NextResponse.next();
  }

  if (isSeoDocument) {
    response = withHostCacheIsolation(response);
  }

  if (isMissionHub) {
    const existing = req.cookies.get(MISSION_HUB_VISITOR_COOKIE)?.value;
    if (!isValidVisitorKey(existing)) {
      response.cookies.set(MISSION_HUB_VISITOR_COOKIE, crypto.randomUUID(), visitorCookieOptions);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
    // Dotted SEO documents are excluded by the catch-all above; include explicitly
    // so host isolation headers + Vary: Host apply per publication/ZOAM host.
    "/robots.txt",
    "/sitemap.xml",
  ],
};
