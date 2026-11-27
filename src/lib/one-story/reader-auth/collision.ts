import "server-only";

/**
 * Same-email policy (Phase 4B.1):
 *
 * A ZOAM `User` (ADMIN / STAFF / CUSTOMER) and a ONE STORY `OneStoryReader` MAY share
 * the same email address. Identities remain entirely separate:
 * - No account linking or merging
 * - No inherited roles or permissions
 * - Reader magic links never create Auth.js / ZOAM sessions
 * - Reader cookies are host-only (`os_reader_session`) and never authorize ZOAM routes
 * - Authorization for reader pages loads `OneStoryReader` + revocable session rows only
 *
 * Therefore we do **not** block magic links on ZOAM email collision, and we do **not**
 * send collision notification emails.
 *
 * If a future change ever shared Auth.js cookies, JWT secrets, or `User` rows for
 * reader sign-in, this policy would become unsafe and must be revisited.
 */

export const ONE_STORY_ALLOWS_SAME_EMAIL_AS_ZOAM = true;

/** Compile-time / test helper documenting the isolation invariant. */
export function assertReaderIdentityIsolatedFromZoamUser(): {
  sharesUserTable: false;
  sharesAuthJsSession: false;
  inheritsZoamRoles: false;
  allowsSameEmail: true;
} {
  return {
    sharesUserTable: false,
    sharesAuthJsSession: false,
    inheritsZoamRoles: false,
    allowsSameEmail: true,
  };
}
