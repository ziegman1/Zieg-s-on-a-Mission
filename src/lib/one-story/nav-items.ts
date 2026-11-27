import type { OneStorySurface } from "@/lib/one-story/site";
import {
  oneStoryAboutHref,
  oneStoryAccountHref,
  oneStoryExploreHref,
  oneStoryHomePath,
  oneStoryJourneyHref,
  oneStorySignInHref,
  oneStorySubscribeHref,
} from "@/lib/one-story/site";

/** Client-safe public flags (build-time / NEXT_PUBLIC). Server routes still gate with server flags. */
const readerAuthPublic =
  process.env.NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED?.trim() === "1";
const journeyPublic =
  process.env.NEXT_PUBLIC_ONE_STORY_JOURNEY_ENABLED?.trim() === "1";
const subscriptionsPublic =
  process.env.NEXT_PUBLIC_ONE_STORY_SUBSCRIPTIONS_ENABLED?.trim() === "1";

export type OneStoryNavItem = {
  id: string;
  label: string;
  href?: string;
  available: boolean;
  note?: string;
  /** Ancient Gold CTA styling for Subscribe. */
  emphasis?: "default" | "gold-cta";
};

export type OneStoryNavOptions = {
  /** When true, replace Sign In with My Account. */
  readerSignedIn?: boolean;
};

export function defaultOneStoryNavItems(
  surface: OneStorySurface,
  mode: "public" | "preview",
  options: OneStoryNavOptions = {},
): OneStoryNavItem[] {
  const home = oneStoryHomePath(surface);
  const explore = oneStoryExploreHref(surface);
  const isPreview = mode === "preview";
  const signedIn = Boolean(options.readerSignedIn);

  return [
    { id: "home", label: "ONE STORY Home", href: home, available: true },
    {
      id: "explore",
      label: "Explore the Story",
      href: isPreview ? "/admin/one-story/preview/explore" : explore,
      available: true,
    },
    {
      id: "journey",
      label: "My Journey",
      href: isPreview ? "/admin/one-story/preview/journey" : oneStoryJourneyHref(surface),
      available: isPreview || journeyPublic || readerAuthPublic,
      note: isPreview
        ? "Preview"
        : journeyPublic || readerAuthPublic
          ? undefined
          : "Coming later",
    },
    {
      id: "subscribe",
      label: "Subscribe",
      href:
        isPreview || subscriptionsPublic
          ? oneStorySubscribeHref(surface)
          : undefined,
      available: isPreview || subscriptionsPublic,
      emphasis: "gold-cta",
      note: isPreview
        ? "Preview"
        : subscriptionsPublic
          ? undefined
          : "Coming later",
    },
    {
      id: "about",
      label: "About",
      href: oneStoryAboutHref(surface),
      available: true,
    },
    signedIn
      ? {
          id: "account",
          label: "My Account",
          href: oneStoryAccountHref(surface),
          available: true,
        }
      : {
          id: "signin",
          label: "Sign In",
          href: isPreview || readerAuthPublic ? oneStorySignInHref(surface) : undefined,
          available: isPreview || readerAuthPublic,
          note: isPreview ? "Preview" : readerAuthPublic ? undefined : "Coming later",
        },
  ];
}

/** Infer active nav id from pathname for header highlighting. */
export function inferOneStoryActiveNavId(pathname: string | null): string {
  if (!pathname) return "home";
  const p = pathname.replace(/\/+$/, "") || "/";

  if (p === "/admin/one-story/preview/explore" || p.endsWith("/explore")) return "explore";
  if (p.includes("/journey")) return "journey";
  if (p.includes("/subscribe")) return "subscribe";
  if (p.endsWith("/about") || p.includes("/about")) return "about";
  if (p.includes("/account")) return "account";
  if (p.includes("/sign-in")) return "signin";
  if (p === "/" || p === "/one-story" || p === "/admin/one-story/preview") {
    return "home";
  }
  if (
    p.includes("/parts/") ||
    p.includes("/day/") ||
    p.includes("/preview/day/") ||
    p.includes("/preview/parts/")
  ) {
    return "explore";
  }
  return "home";
}
