import "server-only";

import type { OneStoryReaderSession } from "@/lib/one-story/reader-auth/session";
import {
  getOneStoryOwnerTestingConfigError,
  isEmailOnOwnerTestingAllowlist,
  isOneStoryOwnerTestingEnabled,
} from "@/lib/one-story/owner-testing/config";

export type OwnerTestingAuthorization =
  | { ok: true; email: string; readerId: string }
  | { ok: false; status: 401 | 403 | 503; error: string };

/**
 * Authorize an authenticated ONE STORY reader for owner-testing surfaces.
 * Requires: feature flag, valid config, verified session, allowlisted email.
 * Never grants access from query params alone.
 */
export function authorizeOneStoryOwnerTesting(
  session: OneStoryReaderSession | null | undefined,
): OwnerTestingAuthorization {
  if (!isOneStoryOwnerTestingEnabled()) {
    return {
      ok: false,
      status: 503,
      error: "Owner testing is not available.",
    };
  }
  const configError = getOneStoryOwnerTestingConfigError();
  if (configError) {
    return { ok: false, status: 503, error: configError };
  }
  if (!session?.readerId || !session.email) {
    return {
      ok: false,
      status: 401,
      error: "Sign in with an allowlisted ONE STORY reader account to continue.",
    };
  }
  if (!isEmailOnOwnerTestingAllowlist(session.email)) {
    return {
      ok: false,
      status: 403,
      error: "This account is not authorized for owner testing.",
    };
  }
  return {
    ok: true,
    email: session.email,
    readerId: session.readerId,
  };
}
