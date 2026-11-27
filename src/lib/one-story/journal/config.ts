import "server-only";

import {
  getProductionMockPersistenceError,
  resolveOneStoryPersistenceMode,
} from "@/lib/one-story/persistence-guards";

/** Production-safe default: journaling stays off until explicitly enabled. */
export function isOneStoryJournalEnabled(): boolean {
  return process.env.ONE_STORY_JOURNAL_ENABLED?.trim() === "1";
}

/**
 * Persistence mode:
 * - `mock` — in-process store for local/admin preview (never writes shared DB)
 * - `database` — Prisma encrypted rows (requires migration + keys)
 *
 * Default: mock when NODE_ENV is test, otherwise database.
 * Production rejects env-configured mock (see getJournalEncryptionConfigError).
 */
export function getOneStoryJournalPersistenceMode(): "mock" | "database" {
  return resolveOneStoryPersistenceMode(
    process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE,
  );
}

export const ONE_STORY_JOURNAL_MAX_CHARS = 50_000;
export const ONE_STORY_JOURNAL_AUTOSAVE_MS = 1200;

export function getActiveJournalKeyVersion(): number {
  const raw = process.env.ONE_STORY_JOURNAL_ACTIVE_KEY_VERSION?.trim();
  const n = raw ? Number.parseInt(raw, 10) : 1;
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/**
 * Resolve a versioned journal encryption key (32 bytes).
 * Prefers ONE_STORY_JOURNAL_ENCRYPTION_KEY_V{n}, then ONE_STORY_JOURNAL_ENCRYPTION_KEY for v1.
 */
export function getJournalEncryptionKeyMaterial(
  version = getActiveJournalKeyVersion(),
): Buffer | null {
  const versioned =
    process.env[`ONE_STORY_JOURNAL_ENCRYPTION_KEY_V${version}`]?.trim() ||
    (version === 1 ? process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY?.trim() : "") ||
    "";
  if (!versioned) return null;
  try {
    // Accept base64url or standard base64.
    const normalized = versioned.replace(/-/g, "+").replace(/_/g, "/");
    const pad =
      normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    const buf = Buffer.from(normalized + pad, "base64");
    if (buf.length !== 32) return null;
    return buf;
  } catch {
    return null;
  }
}

export function getJournalEncryptionConfigError(): string | null {
  if (!isOneStoryJournalEnabled()) {
    return "ONE STORY journaling is disabled.";
  }
  const mode = getOneStoryJournalPersistenceMode();
  const mockProd = getProductionMockPersistenceError("ONE STORY journaling", mode);
  if (mockProd) return mockProd;
  if (mode === "mock") {
    // Non-production mock may operate without keys (in-memory simulation).
    return null;
  }
  const version = getActiveJournalKeyVersion();
  if (!getJournalEncryptionKeyMaterial(version)) {
    return `ONE_STORY_JOURNAL_ENCRYPTION_KEY_V${version} (32-byte key) is required for database persistence.`;
  }
  return null;
}
