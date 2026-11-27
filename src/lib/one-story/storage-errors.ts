import { supabaseServiceRoleKeyErrorMessage } from "@/lib/supabase/config-env";
import { ONE_STORY_ASSETS_BUCKET } from "@/lib/one-story/storage-paths";

export type OneStoryUploadKind = "pdf" | "image" | "audio" | "book";

/**
 * Map Supabase Storage API errors for ONE STORY admin uploads.
 * Intentionally does not mention newsletter-assets.
 */
export function mapOneStoryStorageErrorMessage(
  message: string,
  statusCode?: string | number,
  kind: OneStoryUploadKind = "pdf",
): string {
  const lower = message.toLowerCase();
  const code = String(statusCode ?? "");

  if (
    code === "404" ||
    lower.includes("bucket not found") ||
    (lower.includes("bucket") && lower.includes("not found"))
  ) {
    return `Storage bucket not configured. Create the private "${ONE_STORY_ASSETS_BUCKET}" bucket (see docs/one-story-storage.md).`;
  }

  if (
    lower.includes("invalid compact jws") ||
    lower.includes("expected 3 parts in jwt") ||
    (lower.includes("jwt") && lower.includes("malformed"))
  ) {
    return supabaseServiceRoleKeyErrorMessage("new_secret_format");
  }

  if (lower.includes("placeholder") || lower.includes("too short")) {
    return supabaseServiceRoleKeyErrorMessage("placeholder");
  }

  if (
    lower.includes("unauthorized") ||
    lower.includes("invalid api key") ||
    code === "401"
  ) {
    return "You are not authorized to upload. Check SUPABASE_SERVICE_ROLE_KEY (legacy service_role JWT).";
  }

  if (
    lower.includes("forbidden") ||
    lower.includes("permission denied") ||
    lower.includes("row-level security") ||
    code === "403"
  ) {
    return `Supabase Storage policy rejected upload. Confirm private "${ONE_STORY_ASSETS_BUCKET}" policies (docs/one-story-storage.md).`;
  }

  if (
    lower.includes("payload too large") ||
    lower.includes("file size") ||
    lower.includes("too large") ||
    code === "413"
  ) {
    if (kind === "image") return "Cover image exceeds 8 MB.";
    if (kind === "audio") return "Audio exceeds 40 MB.";
    if (kind === "book") return "Book PDF exceeds 80 MB.";
    return "PDF exceeds 20 MB.";
  }

  if (
    lower.includes("mime") ||
    lower.includes("not allowed") ||
    lower.includes("not supported") ||
    (lower.includes("invalid") && lower.includes("type"))
  ) {
    if (kind === "image") return "Cover must be JPEG, PNG, or WebP.";
    if (kind === "audio") return "Audio must be MP3, M4A/AAC, WAV, or OGG.";
    return "PDF type not allowed on the ONE STORY storage bucket.";
  }

  if (lower.includes("duplicate") || lower.includes("already exists")) {
    return "Upload conflict. Try again.";
  }

  return message.trim() || "Unknown storage error.";
}
