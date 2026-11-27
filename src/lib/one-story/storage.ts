import "server-only";

import { getSupabaseStorageAdmin } from "@/lib/supabase/storage-admin";
import { mapOneStoryStorageErrorMessage } from "@/lib/one-story/storage-errors";
import {
  ONE_STORY_ASSETS_BUCKET,
  ONE_STORY_AUDIO_MAX_BYTES,
  ONE_STORY_AUDIO_MIME,
  ONE_STORY_BOOK_PDF_MAX_BYTES,
  ONE_STORY_COVER_MAX_BYTES,
  ONE_STORY_COVER_MIME,
  ONE_STORY_PDF_MAX_BYTES,
  ONE_STORY_STORAGE_PREFIX,
  buildOneStoryAudioPath,
  buildOneStoryBookPdfPath,
  buildOneStoryCoverPath,
  buildOneStoryPartMediaMetaPath,
  buildOneStoryPdfPath,
  detectCoverMime,
  extForAudioMime,
  extForCoverMime,
  isPdfMagic,
  oneStoryPdfDownloadPath,
  type OneStoryPartMediaMeta,
} from "./storage-paths";

export {
  ONE_STORY_ASSETS_BUCKET,
  ONE_STORY_AUDIO_MAX_BYTES,
  ONE_STORY_AUDIO_MIME,
  ONE_STORY_BOOK_PDF_MAX_BYTES,
  ONE_STORY_COVER_MAX_BYTES,
  ONE_STORY_COVER_MIME,
  ONE_STORY_PDF_MAX_BYTES,
  ONE_STORY_STORAGE_PREFIX,
  buildOneStoryAudioPath,
  buildOneStoryBookPdfPath,
  buildOneStoryCoverPath,
  buildOneStoryPartMediaMetaPath,
  buildOneStoryPdfPath,
  detectCoverMime,
  extForAudioMime,
  extForCoverMime,
  isPdfMagic,
  oneStoryAudioMediaPath,
  oneStoryBookPdfMediaPath,
  oneStoryCoverMediaPath,
  oneStoryPdfDownloadPath,
  parseDayNumberFromPdfFilename,
  type OneStoryCoverAspect,
  type OneStoryListeningLink,
  type OneStoryPartMediaMeta,
} from "./storage-paths";

function assertOneStoryPath(path: string): void {
  if (!path.startsWith(`${ONE_STORY_STORAGE_PREFIX}/`)) {
    throw new Error("Invalid ONE STORY storage path.");
  }
}

/**
 * Upload a PDF into the private ONE STORY bucket.
 * Returns an app download path (authorization enforced by `/api/one-story/pdf/[id]`).
 */
export async function uploadOneStoryPdf(
  bytes: Buffer,
  devotionId: string,
): Promise<{ url: string; path: string }> {
  if (!isPdfMagic(bytes)) {
    throw new Error("File is not a valid PDF (missing %PDF- signature).");
  }
  if (bytes.length > ONE_STORY_PDF_MAX_BYTES) {
    throw new Error("PDF must be 20 MB or smaller.");
  }

  const supabase = getSupabaseStorageAdmin();
  const path = buildOneStoryPdfPath(devotionId);
  const { error } = await supabase.storage.from(ONE_STORY_ASSETS_BUCKET).upload(path, bytes, {
    contentType: "application/pdf",
    cacheControl: "private, max-age=3600",
    upsert: false,
  });
  if (error) {
    throw new Error(
      mapOneStoryStorageErrorMessage(error.message || "Upload failed", error.statusCode, "pdf"),
    );
  }

  return { url: oneStoryPdfDownloadPath(devotionId), path };
}

export async function downloadOneStoryPdfObject(
  path: string,
): Promise<{ bytes: Buffer; contentType: string }> {
  return downloadOneStoryObjectBytes(path, "application/pdf");
}

export async function downloadOneStoryObjectBytes(
  path: string,
  fallbackContentType = "application/octet-stream",
): Promise<{ bytes: Buffer; contentType: string }> {
  assertOneStoryPath(path);
  const supabase = getSupabaseStorageAdmin();
  const { data, error } = await supabase.storage.from(ONE_STORY_ASSETS_BUCKET).download(path);
  if (error || !data) {
    throw new Error(error?.message || "Object not found in storage.");
  }
  const bytes = Buffer.from(await data.arrayBuffer());
  return { bytes, contentType: data.type || fallbackContentType };
}

export async function removeOneStoryStorageObject(path: string | null | undefined): Promise<void> {
  if (!path?.startsWith(`${ONE_STORY_STORAGE_PREFIX}/`)) return;
  const supabase = getSupabaseStorageAdmin();
  await supabase.storage.from(ONE_STORY_ASSETS_BUCKET).remove([path]);
}

async function uploadBytes(
  path: string,
  bytes: Buffer,
  contentType: string,
  upsert: boolean,
): Promise<void> {
  const supabase = getSupabaseStorageAdmin();
  const { error } = await supabase.storage.from(ONE_STORY_ASSETS_BUCKET).upload(path, bytes, {
    contentType,
    cacheControl: "private, max-age=3600",
    upsert,
  });
  if (error) {
    const kind = contentType.startsWith("image/")
      ? "image"
      : contentType.startsWith("audio/")
        ? "audio"
        : contentType === "application/pdf"
          ? "book"
          : "pdf";
    throw new Error(
      mapOneStoryStorageErrorMessage(error.message || "Upload failed", error.statusCode, kind),
    );
  }
}

export async function uploadOneStoryCoverBytes(
  bytes: Buffer,
  partId: string,
  declaredContentType?: string,
): Promise<{ path: string; contentType: string }> {
  if (bytes.length < 1 || bytes.length > ONE_STORY_COVER_MAX_BYTES) {
    throw new Error("Cover image must be between 1 byte and 8 MB.");
  }
  const contentType = detectCoverMime(bytes, declaredContentType);
  if (!contentType || !ONE_STORY_COVER_MIME.has(contentType)) {
    throw new Error("Cover must be JPEG, PNG, or WebP.");
  }
  const path = buildOneStoryCoverPath(partId, extForCoverMime(contentType));
  await uploadBytes(path, bytes, contentType, false);
  return { path, contentType };
}

export async function uploadOneStoryAudioBytes(
  bytes: Buffer,
  partId: string,
  declaredContentType?: string,
): Promise<{ path: string; contentType: string }> {
  if (bytes.length < 1 || bytes.length > ONE_STORY_AUDIO_MAX_BYTES) {
    throw new Error("Audio must be between 1 byte and 40 MB.");
  }
  const raw = (declaredContentType || "audio/mpeg").toLowerCase();
  const contentType =
    raw === "audio/mp3"
      ? "audio/mpeg"
      : ONE_STORY_AUDIO_MIME.has(raw)
        ? raw
        : null;
  if (!contentType) {
    throw new Error("Audio must be MP3, M4A/AAC, WAV, or OGG.");
  }
  const path = buildOneStoryAudioPath(partId, extForAudioMime(contentType));
  await uploadBytes(path, bytes, contentType, true);
  await mergeOneStoryPartMediaMeta(partId, {
    audioExt: extForAudioMime(contentType),
    audioContentType: contentType,
  });
  return { path, contentType };
}

export async function uploadOneStoryBookPdfBytes(
  bytes: Buffer,
  partId: string,
): Promise<{ path: string }> {
  if (!isPdfMagic(bytes)) {
    throw new Error("File is not a valid PDF (missing %PDF- signature).");
  }
  if (bytes.length < 1 || bytes.length > ONE_STORY_BOOK_PDF_MAX_BYTES) {
    throw new Error("Book PDF must be between 1 byte and 80 MB.");
  }
  const path = buildOneStoryBookPdfPath(partId);
  await uploadBytes(path, bytes, "application/pdf", true);
  return { path };
}

export async function readOneStoryPartMediaMeta(partId: string): Promise<OneStoryPartMediaMeta> {
  const path = buildOneStoryPartMediaMetaPath(partId);
  try {
    const { bytes } = await downloadOneStoryObjectBytes(path, "application/json");
    const parsed = JSON.parse(bytes.toString("utf8")) as OneStoryPartMediaMeta;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export async function writeOneStoryPartMediaMeta(
  partId: string,
  meta: OneStoryPartMediaMeta,
): Promise<OneStoryPartMediaMeta> {
  const path = buildOneStoryPartMediaMetaPath(partId);
  const bytes = Buffer.from(JSON.stringify(meta, null, 2), "utf8");
  await uploadBytes(path, bytes, "application/json", true);
  return meta;
}

export async function mergeOneStoryPartMediaMeta(
  partId: string,
  patch: Partial<OneStoryPartMediaMeta>,
): Promise<OneStoryPartMediaMeta> {
  const current = await readOneStoryPartMediaMeta(partId);
  const next: OneStoryPartMediaMeta = { ...current, ...patch };
  if (patch.listeningLinks !== undefined) {
    next.listeningLinks = patch.listeningLinks;
  }
  // Allow clearing optional keys by passing undefined explicitly in the patch object.
  for (const key of Object.keys(patch) as Array<keyof OneStoryPartMediaMeta>) {
    if (patch[key] === undefined) {
      delete next[key];
    }
  }
  return writeOneStoryPartMediaMeta(partId, next);
}

async function listOneStoryPartFiles(partId: string): Promise<string[]> {
  const safeId = partId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "unknown";
  const prefix = `${ONE_STORY_STORAGE_PREFIX}/parts/${safeId}`;
  const supabase = getSupabaseStorageAdmin();
  const { data, error } = await supabase.storage.from(ONE_STORY_ASSETS_BUCKET).list(prefix, {
    limit: 100,
  });
  if (error || !data) return [];
  return data.map((f) => f.name);
}

export async function findOneStoryAudioPath(
  partId: string,
): Promise<{ path: string; contentType: string } | null> {
  const safeId = partId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "unknown";
  const prefix = `${ONE_STORY_STORAGE_PREFIX}/parts/${safeId}`;
  const names = await listOneStoryPartFiles(partId);
  const meta = await readOneStoryPartMediaMeta(partId);

  const normalizeAudioContentType = (ext: string, declared?: string | null): string => {
    const d = (declared || "").toLowerCase();
    if (ext === "wav" || d.includes("wav")) return "audio/wav";
    if (ext === "ogg" || d.includes("ogg")) return "audio/ogg";
    if (
      ext === "m4a" ||
      ext === "aac" ||
      d.includes("m4a") ||
      d.includes("aac") ||
      d === "audio/mp4"
    ) {
      // Browsers resolve M4A duration/seeking more reliably with audio/mp4 than audio/x-m4a.
      return "audio/mp4";
    }
    if (d === "audio/mpeg" || d === "audio/mp3") return "audio/mpeg";
    return d || "audio/mpeg";
  };

  if (meta.audioExt) {
    const expected = `audio.${meta.audioExt}`;
    if (names.some((n) => n.toLowerCase() === expected.toLowerCase())) {
      return {
        path: buildOneStoryAudioPath(partId, meta.audioExt),
        contentType: normalizeAudioContentType(meta.audioExt, meta.audioContentType),
      };
    }
  }

  const audio = names.find((n) => /^audio\./i.test(n));
  if (!audio) return null;
  const ext = audio.split(".").pop()?.toLowerCase() || "mp3";
  return {
    path: `${prefix}/${audio}`,
    contentType: normalizeAudioContentType(ext, meta.audioContentType),
  };
}

export async function findOneStoryBookPdfPath(partId: string): Promise<string | null> {
  const names = await listOneStoryPartFiles(partId);
  return names.some((n) => n.toLowerCase() === "book.pdf")
    ? buildOneStoryBookPdfPath(partId)
    : null;
}
