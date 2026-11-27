import { oneStoryAudioMediaPath, oneStoryPdfDownloadPath } from "@/lib/one-story/storage-paths";
import { extractYouTubeVideoId } from "@/lib/one-story/youtube";
import type { DevotionEmailMultimedia } from "@/lib/one-story/email/devotion-email";

function isHostedAudioUrl(audioUrl: string | null | undefined): boolean {
  if (!audioUrl) return false;
  return /^\/api\/one-story\/media\/audio\//.test(audioUrl.trim());
}

function isExternalAudioUrl(audioUrl: string | null | undefined): boolean {
  if (!audioUrl) return false;
  const u = audioUrl.trim();
  if (isHostedAudioUrl(u)) return false;
  try {
    const parsed = new URL(u);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Resolve optional email multimedia links from published row fields.
 * Keeps the delivery engine free of auth/storage admin imports for unit tests.
 * Only call when the part/devotion are publicly eligible.
 */
export function resolveDevotionEmailMultimedia(input: {
  origin: string;
  devotionId: string;
  pdfPath?: string | null;
  partId: string;
  audioUrl?: string | null;
  musicVideoUrl?: string | null;
  /** When true, treat configured audio as hosted even without an absolute URL. */
  preferHostedAudioRoute?: boolean;
}): DevotionEmailMultimedia {
  const origin = input.origin.replace(/\/$/, "");
  let listenUrl: string | null = null;
  let watchUrl: string | null = null;
  let pdfUrl: string | null = null;

  if (isHostedAudioUrl(input.audioUrl) || input.preferHostedAudioRoute) {
    listenUrl = `${origin}${oneStoryAudioMediaPath(input.partId)}`;
  } else if (isExternalAudioUrl(input.audioUrl)) {
    listenUrl = input.audioUrl!.trim();
  }

  const youtubeId = extractYouTubeVideoId(input.musicVideoUrl);
  if (youtubeId) {
    watchUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
  } else if (input.musicVideoUrl?.trim() && /^https?:\/\//i.test(input.musicVideoUrl.trim())) {
    watchUrl = input.musicVideoUrl.trim();
  }

  if (input.pdfPath?.trim()) {
    pdfUrl = `${origin}${oneStoryPdfDownloadPath(input.devotionId)}`;
  }

  return { listenUrl, watchUrl, pdfUrl };
}
