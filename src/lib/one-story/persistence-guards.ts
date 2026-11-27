import "server-only";

import { getZoamEnv } from "@/lib/runtime-guards";

/**
 * Runtime surfaces where in-memory / mock persistence must never back
 * public or owner-testing reader functionality.
 */
export function isOneStoryProductionRuntime(): boolean {
  if (process.env.NODE_ENV === "production") return true;
  if (getZoamEnv() === "production") return true;
  const vercel = (process.env.VERCEL_ENV ?? "").trim().toLowerCase();
  return vercel === "production";
}

/**
 * Resolve a persistence mode from env.
 * - Explicit mock/test → mock (rejected in production by {@link getProductionMockPersistenceError})
 * - Explicit database/db → database
 * - Unset → mock in NODE_ENV=test, otherwise database
 */
export function resolveOneStoryPersistenceMode(
  raw: string | null | undefined,
): "mock" | "database" {
  const mode = (raw ?? "").trim().toLowerCase();
  if (mode === "mock" || mode === "test") return "mock";
  if (mode === "database" || mode === "db") return "database";
  if (process.env.NODE_ENV === "test") return "mock";
  return "database";
}

/**
 * Fail closed when production is configured for mock persistence.
 * Admin preview may still pass forceMock after requireAdminSession — that path
 * never relies on this env mode for production safety.
 */
export function getProductionMockPersistenceError(
  featureLabel: string,
  mode: "mock" | "database",
): string | null {
  if (mode === "mock" && isOneStoryProductionRuntime()) {
    return `${featureLabel} cannot use mock or in-memory persistence in production. Set persistence mode to database (after migrations) or disable the feature.`;
  }
  return null;
}

/**
 * Whether env-configured mock mode may be used for a non-forced call.
 * Returns false in production even if env says mock (caller should surface config error).
 */
export function mayUseConfiguredMockPersistence(
  mode: "mock" | "database",
): boolean {
  if (mode !== "mock") return false;
  return !isOneStoryProductionRuntime();
}

/**
 * Admin preview may pass forceMock after requireAdminSession.
 * Env-configured mock is never honored on production runtimes.
 */
export function shouldUseMockPersistence(
  forceMock: boolean | undefined,
  mode: "mock" | "database",
): boolean {
  if (forceMock) return true;
  return mayUseConfiguredMockPersistence(mode);
}
