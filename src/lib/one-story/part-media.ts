import "server-only";

import {
  findOneStoryAudioPath,
  findOneStoryBookPdfPath,
  oneStoryAudioMediaPath,
  oneStoryBookPdfMediaPath,
  oneStoryCoverMediaPath,
  readOneStoryPartMediaMeta,
} from "@/lib/one-story/storage";
import { isExternalAudioUrl, isOneStoryHostedAudioUrl } from "@/lib/one-story/media-access";
import {
  type OneStoryAssetPresence,
  type OneStoryPartMediaView,
} from "@/lib/one-story/part-media-types";
import { extractYouTubeVideoId } from "@/lib/one-story/youtube";
import type { OneStoryPartRecord, OneStoryPublicationStatus } from "@/lib/one-story/types";

export type { OneStoryAssetPresence, OneStoryPartMediaView } from "@/lib/one-story/part-media-types";

function presence(
  configured: boolean,
  status: OneStoryPublicationStatus,
): OneStoryAssetPresence {
  if (!configured) return "missing";
  return status === "PUBLISHED" ? "configured-published" : "configured-draft";
}

export async function resolveOneStoryPartMedia(
  part: Pick<
    OneStoryPartRecord,
    | "id"
    | "status"
    | "title"
    | "coverImageUrl"
    | "coverImagePath"
    | "songTitle"
    | "audioUrl"
    | "musicVideoUrl"
  >,
): Promise<OneStoryPartMediaView> {
  let meta = {} as Awaited<ReturnType<typeof readOneStoryPartMediaMeta>>;
  let hasStoredAudio = false;
  let hasBookPdf = false;

  try {
    meta = await readOneStoryPartMediaMeta(part.id);
    hasStoredAudio = Boolean(await findOneStoryAudioPath(part.id));
    hasBookPdf = Boolean(await findOneStoryBookPdfPath(part.id));
  } catch {
    // Storage may be unconfigured in some environments; fall back to row fields.
  }

  const hasStoredCover = Boolean(part.coverImagePath);
  const coverSrc = hasStoredCover
    ? oneStoryCoverMediaPath(part.id)
    : part.coverImageUrl?.trim() || null;

  let audioSrc: string | null = null;
  let audioIsExternal = false;
  if (hasStoredAudio || isOneStoryHostedAudioUrl(part.audioUrl)) {
    audioSrc = oneStoryAudioMediaPath(part.id);
  } else if (isExternalAudioUrl(part.audioUrl)) {
    audioSrc = part.audioUrl!.trim();
    audioIsExternal = true;
  }

  const youtubeId = extractYouTubeVideoId(part.musicVideoUrl);
  const listeningLinks = Array.isArray(meta.listeningLinks) ? meta.listeningLinks : [];

  return {
    coverSrc,
    coverAlt: meta.coverAlt?.trim() || `${part.title} cover artwork`,
    coverAspect: meta.coverAspect ?? "auto",
    hasStoredCover,
    songTitle: part.songTitle,
    audioSrc,
    audioIsExternal,
    hasStoredAudio,
    musicVideoUrl: part.musicVideoUrl,
    youtubeId,
    listeningLinks,
    bookPdfUrl: hasBookPdf ? oneStoryBookPdfMediaPath(part.id) : null,
    hasBookPdf,
    meta,
    statusBadges: {
      cover: presence(Boolean(coverSrc), part.status),
      audio: presence(Boolean(audioSrc), part.status),
      video: presence(Boolean(youtubeId || part.musicVideoUrl), part.status),
      book: presence(hasBookPdf, part.status),
    },
  };
}
