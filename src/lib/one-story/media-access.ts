import "server-only";

import { auth } from "@/auth";
import type { OneStoryPublicationStatus } from "@/lib/one-story/types";

export async function canAccessOneStoryMedia(
  status: OneStoryPublicationStatus | null | undefined,
): Promise<{ allowed: boolean; isStaff: boolean }> {
  const isPublished = status === "PUBLISHED";
  if (isPublished) return { allowed: true, isStaff: false };

  const session = await auth();
  const role = session?.user?.role;
  const isStaff = Boolean(role && ["ADMIN", "STAFF"].includes(role));
  return { allowed: isStaff, isStaff };
}

/** True when audioUrl points at our authorized media route (uploaded file). */
export function isOneStoryHostedAudioUrl(audioUrl: string | null | undefined): boolean {
  if (!audioUrl) return false;
  return /^\/api\/one-story\/media\/audio\//.test(audioUrl.trim());
}

/** External https audio URL (not our media route). */
export function isExternalAudioUrl(audioUrl: string | null | undefined): boolean {
  if (!audioUrl) return false;
  const u = audioUrl.trim();
  if (isOneStoryHostedAudioUrl(u)) return false;
  try {
    const parsed = new URL(u);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
