import { scriptureHasContent, normalizeScripturePassages } from "./scripture";
import { isValidOneStorySlug } from "./slug";
import { sanitizeOneStoryPlainField, isSafeHttpUrl } from "./sanitize";
import type {
  OneStoryDevotionInput,
  OneStoryPartInput,
  OneStoryPublicationStatus,
  OneStoryScripturePassage,
} from "./types";

export type ValidationIssue = { field: string; message: string };

export function validatePartInput(
  input: OneStoryPartInput,
  intent: "draft" | "publish",
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!Number.isInteger(input.partNumber) || input.partNumber < 1) {
    issues.push({ field: "partNumber", message: "Part number must be a positive integer." });
  }
  if (!input.title?.trim()) {
    issues.push({ field: "title", message: "Title is required." });
  }
  if (input.slug != null && input.slug.trim() && !isValidOneStorySlug(input.slug.trim())) {
    issues.push({ field: "slug", message: "Slug must be lowercase letters, numbers, and hyphens." });
  }
  for (const [field, url] of [
    ["audioUrl", input.audioUrl],
    ["musicVideoUrl", input.musicVideoUrl],
    ["coverImageUrl", input.coverImageUrl],
  ] as const) {
    if (url && !isSafeHttpUrl(url) && !url.startsWith("/")) {
      issues.push({ field, message: `${field} must be an http(s) URL or site path.` });
    }
  }
  if (intent === "publish" && !input.title?.trim()) {
    issues.push({ field: "title", message: "Title is required to publish." });
  }
  return issues;
}

export function validateDevotionInput(
  input: OneStoryDevotionInput,
  intent: "draft" | "publish",
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!input.partId?.trim()) {
    issues.push({ field: "partId", message: "Part is required." });
  }
  if (!Number.isInteger(input.dayNumber) || input.dayNumber < 1) {
    issues.push({ field: "dayNumber", message: "Day number must be a positive integer." });
  }
  if (!input.title?.trim()) {
    issues.push({ field: "title", message: "Title is required." });
  }
  if (input.slug != null && input.slug.trim() && !isValidOneStorySlug(input.slug.trim())) {
    issues.push({ field: "slug", message: "Slug must be lowercase letters, numbers, and hyphens." });
  }

  const scripture = normalizeScripturePassages(input.scripture ?? []);

  if (intent === "publish") {
    if (!sanitizeOneStoryPlainField(input.lyrics ?? "").trim()) {
      issues.push({ field: "lyrics", message: "Lyrics are required to publish." });
    }
    if (!sanitizeOneStoryPlainField(input.thought ?? "").trim()) {
      issues.push({ field: "thought", message: "Thought is required to publish." });
    }
    if (!scriptureHasContent(scripture)) {
      issues.push({ field: "scripture", message: "At least one Scripture passage is required to publish." });
    }
    if (!sanitizeOneStoryPlainField(input.reflection ?? "").trim()) {
      issues.push({ field: "reflection", message: "Reflection is required to publish." });
    }
    if (!sanitizeOneStoryPlainField(input.response ?? "").trim()) {
      issues.push({ field: "response", message: "Response is required to publish." });
    }
    if (!sanitizeOneStoryPlainField(input.prayer ?? "").trim()) {
      issues.push({ field: "prayer", message: "Prayer is required to publish." });
    }
  }

  return issues;
}

export function normalizeDevotionFields(input: OneStoryDevotionInput): {
  title: string;
  lyrics: string;
  thought: string;
  scripture: OneStoryScripturePassage[];
  reflection: string;
  response: string;
  prayer: string;
} {
  return {
    title: input.title.trim(),
    lyrics: sanitizeOneStoryPlainField(input.lyrics ?? ""),
    thought: sanitizeOneStoryPlainField(input.thought ?? ""),
    scripture: normalizeScripturePassages(input.scripture ?? []),
    reflection: sanitizeOneStoryPlainField(input.reflection ?? ""),
    response: sanitizeOneStoryPlainField(input.response ?? ""),
    prayer: sanitizeOneStoryPlainField(input.prayer ?? ""),
  };
}

export function isPublicationStatus(value: unknown): value is OneStoryPublicationStatus {
  return value === "DRAFT" || value === "PUBLISHED" || value === "ARCHIVED";
}
