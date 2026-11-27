/** Path helpers + file magic — safe for client and server (no storage SDK). */

export const ONE_STORY_STORAGE_PREFIX = "one-story";

/** Dedicated private bucket for ONE STORY media (not newsletter-assets). */
export const ONE_STORY_ASSETS_BUCKET = "one-story-assets";

export const ONE_STORY_PDF_MAX_BYTES = 20 * 1024 * 1024;
export const ONE_STORY_COVER_MAX_BYTES = 8 * 1024 * 1024;
export const ONE_STORY_AUDIO_MAX_BYTES = 40 * 1024 * 1024;
export const ONE_STORY_BOOK_PDF_MAX_BYTES = 80 * 1024 * 1024;

export const ONE_STORY_COVER_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ONE_STORY_AUDIO_MIME = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
]);

export type OneStoryCoverAspect = "square" | "portrait" | "auto";

export type OneStoryListeningLink = {
  label: string;
  url: string;
};

export type OneStoryPartMediaMeta = {
  coverAlt?: string;
  coverAspect?: OneStoryCoverAspect;
  listeningLinks?: OneStoryListeningLink[];
  audioContentType?: string;
  audioExt?: string;
};

export function isPdfMagic(bytes: Buffer | Uint8Array): boolean {
  return bytes.subarray(0, 5).toString("utf8") === "%PDF-";
}

export function isJpegMagic(bytes: Buffer | Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export function isPngMagic(bytes: Buffer | Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

export function isWebpMagic(bytes: Buffer | Uint8Array): boolean {
  if (bytes.length < 12) return false;
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  return riff === "RIFF" && webp === "WEBP";
}

export function detectCoverMime(
  bytes: Buffer | Uint8Array,
  declared?: string,
): "image/jpeg" | "image/png" | "image/webp" | null {
  if (isJpegMagic(bytes)) return "image/jpeg";
  if (isPngMagic(bytes)) return "image/png";
  if (isWebpMagic(bytes)) return "image/webp";
  const d = (declared ?? "").toLowerCase();
  if (d === "image/jpeg" || d === "image/png" || d === "image/webp") return d;
  return null;
}

export function extForCoverMime(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

export function extForAudioMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("wav")) return "wav";
  if (m.includes("ogg")) return "ogg";
  if (m.includes("aac") || m.includes("m4a") || m === "audio/mp4") return "m4a";
  return "mp3";
}

export function buildOneStoryPdfPath(devotionId: string): string {
  const safeId = devotionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "unknown";
  return `${ONE_STORY_STORAGE_PREFIX}/devotions/${safeId}/${crypto.randomUUID()}.pdf`;
}

export function buildOneStoryCoverPath(partId: string, ext: string): string {
  const safeId = partId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "unknown";
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
  return `${ONE_STORY_STORAGE_PREFIX}/parts/${safeId}/cover-${crypto.randomUUID()}.${safeExt}`;
}

export function buildOneStoryAudioPath(partId: string, ext: string): string {
  const safeId = partId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "unknown";
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "mp3";
  return `${ONE_STORY_STORAGE_PREFIX}/parts/${safeId}/audio.${safeExt}`;
}

export function buildOneStoryBookPdfPath(partId: string): string {
  const safeId = partId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "unknown";
  return `${ONE_STORY_STORAGE_PREFIX}/parts/${safeId}/book.pdf`;
}

export function buildOneStoryPartMediaMetaPath(partId: string): string {
  const safeId = partId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "unknown";
  return `${ONE_STORY_STORAGE_PREFIX}/parts/${safeId}/media-meta.json`;
}

/** App-authorized download URL — never a direct public storage object URL. */
export function oneStoryPdfDownloadPath(devotionId: string): string {
  return `/api/one-story/pdf/${encodeURIComponent(devotionId)}`;
}

export function oneStoryCoverMediaPath(partId: string): string {
  return `/api/one-story/media/cover/${encodeURIComponent(partId)}`;
}

export function oneStoryAudioMediaPath(partId: string): string {
  return `/api/one-story/media/audio/${encodeURIComponent(partId)}`;
}

export function oneStoryBookPdfMediaPath(partId: string): string {
  return `/api/one-story/media/book/${encodeURIComponent(partId)}`;
}

/** Match bulk upload filenames like day-001.pdf / Day_1.pdf / 001.pdf */
export function parseDayNumberFromPdfFilename(filename: string): number | null {
  const base = filename.replace(/^.*[\\/]/, "").replace(/\.pdf$/i, "").trim();
  const patterns = [
    /^day[-_\s]?0*([1-9]\d{0,5})$/i,
    /^0*([1-9]\d{0,5})$/,
  ];
  for (const re of patterns) {
    const m = base.match(re);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isInteger(n) && n >= 1) return n;
    }
  }
  return null;
}
