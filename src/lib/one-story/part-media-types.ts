import type {
  OneStoryCoverAspect,
  OneStoryListeningLink,
  OneStoryPartMediaMeta,
} from "@/lib/one-story/storage-paths";

export type OneStoryAssetPresence = "missing" | "configured-draft" | "configured-published";

export type OneStoryPartMediaView = {
  coverSrc: string | null;
  coverAlt: string;
  coverAspect: OneStoryCoverAspect;
  hasStoredCover: boolean;
  songTitle: string | null;
  audioSrc: string | null;
  audioIsExternal: boolean;
  hasStoredAudio: boolean;
  musicVideoUrl: string | null;
  youtubeId: string | null;
  listeningLinks: OneStoryListeningLink[];
  bookPdfUrl: string | null;
  hasBookPdf: boolean;
  meta: OneStoryPartMediaMeta;
  statusBadges: {
    cover: OneStoryAssetPresence;
    audio: OneStoryAssetPresence;
    video: OneStoryAssetPresence;
    book: OneStoryAssetPresence;
  };
};
