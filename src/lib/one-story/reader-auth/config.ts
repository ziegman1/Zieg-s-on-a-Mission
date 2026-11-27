import "server-only";

import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";

/** Production-safe default: reader auth stays off until explicitly enabled. */
export function isOneStoryReaderAuthEnabled(): boolean {
  return process.env.ONE_STORY_READER_AUTH_ENABLED?.trim() === "1";
}

/** Minimum entropy for the dedicated reader auth secret (bytes of randomness ≈ 32+). */
export const ONE_STORY_READER_AUTH_SECRET_MIN_LENGTH = 32;

/**
 * Dedicated signing secret only — never falls back to AUTH_SECRET / NEXTAUTH_SECRET.
 * Fail closed when missing or too weak.
 */
export function getOneStoryReaderAuthSecret(): string | null {
  const dedicated = process.env.ONE_STORY_READER_AUTH_SECRET?.trim() ?? "";
  if (!dedicated) return null;
  if (dedicated.length < ONE_STORY_READER_AUTH_SECRET_MIN_LENGTH) return null;
  const zoam =
    process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim() || "";
  // Reject accidental reuse of the ZOAM Auth.js secret.
  if (zoam && dedicated === zoam) return null;
  return dedicated;
}

export function getOneStoryReaderAuthSecretError(): string | null {
  const raw = process.env.ONE_STORY_READER_AUTH_SECRET?.trim() ?? "";
  if (!raw) {
    return "ONE_STORY_READER_AUTH_SECRET is required (dedicated; no AUTH_SECRET fallback).";
  }
  if (raw.length < ONE_STORY_READER_AUTH_SECRET_MIN_LENGTH) {
    return `ONE_STORY_READER_AUTH_SECRET must be at least ${ONE_STORY_READER_AUTH_SECRET_MIN_LENGTH} characters.`;
  }
  const zoam =
    process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim() || "";
  if (zoam && raw === zoam) {
    return "ONE_STORY_READER_AUTH_SECRET must not equal AUTH_SECRET / NEXTAUTH_SECRET.";
  }
  return null;
}

/**
 * Fail closed: magic-link issuance requires a trusted public origin + dedicated auth secret.
 */
export function getOneStoryReaderAuthConfigError(): string | null {
  if (!isOneStoryReaderAuthEnabled()) {
    return "ONE STORY reader authentication is disabled.";
  }
  if (!getConfiguredOneStoryPublicOrigin()) {
    return "ONE_STORY_PUBLIC_ORIGIN is required for reader authentication links.";
  }
  const secretError = getOneStoryReaderAuthSecretError();
  if (secretError) return secretError;
  return null;
}

export const ONE_STORY_READER_COOKIE = "os_reader_session";

/**
 * Absolute session lifetime: 14 days.
 * Rationale: personal devotion space on shared/family devices warrants a shorter
 * window than ZOAM admin (30d). Renewal is via a fresh magic link (no silent refresh).
 */
export const ONE_STORY_READER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

/** Magic-link challenge TTL. */
export const ONE_STORY_READER_TOKEN_TTL_MS = 1000 * 60 * 20; // 20 minutes

export const ONE_STORY_READER_REQUEST_LIMIT = 5; // per email per window
export const ONE_STORY_READER_REQUEST_WINDOW_MS = 1000 * 60 * 15;
export const ONE_STORY_READER_REQUEST_IP_LIMIT = 15;
export const ONE_STORY_READER_VERIFY_LIMIT = 10;
export const ONE_STORY_READER_VERIFY_WINDOW_MS = 1000 * 60 * 15;

/** Retention for expired/consumed challenges and revoked sessions (cleanup). */
export const ONE_STORY_READER_AUTH_RETENTION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function normalizeReaderEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidReaderEmail(email: string): boolean {
  const normalized = normalizeReaderEmail(email);
  if (normalized.length < 3 || normalized.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}
