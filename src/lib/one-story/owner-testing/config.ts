import "server-only";

import { normalizeReaderEmail } from "@/lib/one-story/reader-auth/config";
import {
  getProductionMockPersistenceError,
  isOneStoryProductionRuntime,
  resolveOneStoryPersistenceMode,
} from "@/lib/one-story/persistence-guards";

/**
 * Restricted owner-only production testing (Phase 7B).
 *
 * Disabled by default. When enabled:
 * - Only allowlisted emails may receive magic links / use owner-testing routes
 * - Real database persistence is required (mock env config fails closed)
 * - Draft devotionals are reachable only under /owner-testing/* after identity check
 * - Public day routes and publication status are unchanged
 * - Automated delivery stays separately gated
 *
 * Enable / disable via Vercel env — never via URL parameters.
 */

export function isOneStoryOwnerTestingEnabled(): boolean {
  return process.env.ONE_STORY_OWNER_TESTING_ENABLED?.trim() === "1";
}

/** Comma/whitespace-separated allowlist. Empty allowlist ⇒ deny all. */
export function getOneStoryOwnerTestingAllowlist(): readonly string[] {
  const raw = process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST ?? "";
  return raw
    .split(/[,;\s]+/)
    .map((e) => normalizeReaderEmail(e))
    .filter(Boolean);
}

export function isEmailOnOwnerTestingAllowlist(email: string): boolean {
  const normalized = normalizeReaderEmail(email);
  if (!normalized) return false;
  return getOneStoryOwnerTestingAllowlist().includes(normalized);
}

/**
 * When owner testing is enabled, magic-link issuance is restricted to the allowlist
 * unless explicitly overridden (not recommended).
 */
export function isOwnerTestingAuthAllowlistOnly(): boolean {
  if (!isOneStoryOwnerTestingEnabled()) return false;
  const raw = process.env.ONE_STORY_OWNER_TESTING_AUTH_ALLOWLIST_ONLY?.trim();
  if (raw === "0" || raw === "false") return false;
  return true; // default on when owner testing is enabled
}

/**
 * Redemption-time allowlist gate for magic-link confirmation.
 * When owner-testing allowlist-only mode is active:
 * - empty/invalid allowlist ⇒ fail closed
 * - email not currently listed ⇒ reject (even if a challenge was issued earlier)
 * Returns a stable internal reason; callers must surface a generic auth error.
 */
export function getOwnerTestingAuthRedemptionBlockReason(
  emailNormalized: string,
): "allowlist_empty" | "not_allowlisted" | null {
  if (!isOneStoryOwnerTestingEnabled() || !isOwnerTestingAuthAllowlistOnly()) {
    return null;
  }
  const allowlist = getOneStoryOwnerTestingAllowlist();
  if (allowlist.length === 0) return "allowlist_empty";
  if (!allowlist.includes(normalizeReaderEmail(emailNormalized))) {
    return "not_allowlisted";
  }
  return null;
}

/**
 * Optional fixture day for journal testing against a draft devotion without publishing.
 * Defaults to day 1 when unset. Must exist in the catalog.
 */
export function getOneStoryOwnerTestingFixtureDay(): number {
  const raw = process.env.ONE_STORY_OWNER_TESTING_FIXTURE_DAY?.trim();
  const n = raw ? Number.parseInt(raw, 10) : 1;
  if (!Number.isFinite(n) || n < 1 || n > 999) return 1;
  return n;
}

export function getOneStoryOwnerTestingConfigError(): string | null {
  if (!isOneStoryOwnerTestingEnabled()) {
    return "ONE STORY owner testing is disabled.";
  }
  const allowlist = getOneStoryOwnerTestingAllowlist();
  if (allowlist.length === 0) {
    return "ONE_STORY_OWNER_TESTING_ALLOWLIST must list at least one email.";
  }
  // Owner testing always requires real persistence — reject mock env in any runtime
  // where owner testing is enabled on a production-like surface.
  if (isOneStoryProductionRuntime()) {
    const modes: Array<[string, string | undefined]> = [
      ["journal", process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE],
      ["journey", process.env.ONE_STORY_JOURNEY_PERSISTENCE_MODE],
      ["account", process.env.ONE_STORY_ACCOUNT_PERSISTENCE_MODE],
      ["subscription", process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE],
      ["delivery", process.env.ONE_STORY_DELIVERY_PERSISTENCE_MODE],
    ];
    for (const [label, raw] of modes) {
      const mode = resolveOneStoryPersistenceMode(raw);
      const err = getProductionMockPersistenceError(
        `Owner testing (${label})`,
        mode,
      );
      if (err) return err;
    }
  }
  return null;
}

export const ONE_STORY_OWNER_TESTING_PATH_SEGMENT = "owner-testing";
