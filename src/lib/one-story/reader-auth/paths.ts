import type { OneStorySurface } from "@/lib/one-story/site";
import { getOneStoryPathPrefix } from "@/lib/one-story/site";

export function oneStoryAccountHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/account`;
}

export function oneStorySignInCheckEmailHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/sign-in/check-email`;
}

export function oneStorySignInVerifyHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/sign-in/verify`;
}

export function oneStoryJournalHistoryHref(surface: OneStorySurface = "zoam"): string {
  return `${getOneStoryPathPrefix(surface)}/journey/journal`;
}
