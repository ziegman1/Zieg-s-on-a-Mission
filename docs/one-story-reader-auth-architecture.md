# ONE STORY — Phase 4A: Reader Authentication Architecture

**Status:** Phase 4A planning complete. **Phase 4B local implementation** supersedes the Auth.js `READER` role recommendation (see amendment below).  
**Date:** 2026-11-26 (4A) / 2026-11-27 (4B amendment)  
**Environment note:** ONE STORY uses the existing **shared** Supabase Postgres project (same `DATABASE_URL` as the rest of ZOAM). There is no separate development Supabase Auth/DB project assumed. **No migrations applied in 4A/4B.** Production reader auth remains feature-flagged off.

---

## 0. Phase 4B amendment — isolated reader identity (implemented locally)

Phase 4A recommended extending Auth.js with a `READER` role on the shared `User` model. During 4B implementation review, that approach **cannot safely isolate** passwordless magic-link sessions from privileged ZOAM accounts on a shared JWT cookie / shared `User.email` uniqueness constraint without risk of:

- Accidental role elevation or merge on email collision
- Privileged Auth.js sessions being issued via a reader magic-link path
- Cross-host cookie coupling between ZOAM and `onestoryjourney.com`

**4B decision (implemented):** Keep Auth.js Credentials unchanged for `ADMIN` / `STAFF` / `CUSTOMER`. Introduce an **isolated** `OneStoryReader` table + hashed magic-link challenges + host-only `os_reader_session` cookie. Least-privilege “READER” is expressed as a separate identity plane, not a `UserRole` enum value.

**4B.1 amendment:** Same email **may** exist on ZOAM `User` and `OneStoryReader` — no merge, no shared session, no inherited roles, no collision-block emails. `ONE_STORY_READER_AUTH_SECRET` is **mandatory** (no `AUTH_SECRET` fallback). Rate limits are durable Postgres buckets. Sessions are server-revocable (`one_story_reader_sessions`) with a **14-day** absolute lifetime.

Feature flag: `ONE_STORY_READER_AUTH_ENABLED` (and optional `NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED` for nav only). Default **off**. Activation plan: `docs/one-story-phase-4b1-activation-plan.md`.

---

## 1. Executive recommendation (Phase 4A — superseded for identity plane)

**Original 4A recommendation (historical):** Extend Auth.js with a `READER` role. **Do not follow for 4B** — see §0.

Still valid from 4A:

1. ~~A new least-privilege role: `READER` on `User`~~ → **isolated `OneStoryReader`**
2. ONE STORY–specific profile and private data tables (reader auth tables prepared in 4B; journal tables later)
3. **Passwordless email magic-link** flow delivered via **dedicated ONE STORY Resend** (`ONE_STORY_RESEND_API_KEY`)
4. Strict server-side authorization helpers that **never** grant admin, staff, Mission Hub, donor, or commerce access

**Do not introduce Supabase Auth** for ONE STORY readers. Supabase in this codebase is used for **Storage** (and Postgres hosting), not application identity.

**Do not reuse `CUSTOMER` as the ONE STORY reader role.** `CUSTOMER` is Mission Hub / community membership.

---

## 2. Existing authentication audit (read-only findings)

### 2.1 Providers and session model

| Area | Current state |
|---|---|
| Library | Auth.js / NextAuth v5 (`src/auth.ts`) |
| Providers | **Credentials only** (email + password, bcrypt) |
| Session | **JWT strategy**, `maxAge` = 30 days (`AUTH_SESSION_MAX_AGE_SECONDS`) |
| Cookies | `httpOnly`, `sameSite: lax`, `secure` in production |
| Default sign-in page | `/admin/login` |
| Passwordless / magic link | **Not implemented** |
| OAuth (Google, etc.) | **Not configured** |
| Prisma Auth tables | `User`, `Account`, `Session`, `VerificationToken` exist; JWT mode means DB `Session` rows are largely unused for current login |

### 2.2 User and role model

```text
enum UserRole { CUSTOMER | STAFF | ADMIN }
```

| Role | Purpose today | Sign-in |
|---|---|---|
| `ADMIN` | Full admin / owner tooling | Credentials; `requireAdminSession` / `requireAdminOnlySession` |
| `STAFF` | Staff admin (most admin areas; excluded from recruit/donor-sensitive ADMIN-only) | Credentials |
| `CUSTOMER` | Mission Hub community member | Credentials via `/community/login` + join flow |

Helpers:

- `isAdminRole` → `ADMIN` \| `STAFF` (`src/lib/admin-users.ts`)
- `requireAdminSession` / `requireAdminOnlySession` (`src/lib/admin-auth.ts`)
- `canSignInWithCredentials` → admin roles **or** `CUSTOMER` (`src/lib/auth-roles.ts`)
- Community owner checks separate from generic admin in Mission Hub tooling

### 2.3 Supabase Auth

- **Not used** for sign-in.
- Supabase usage: private Storage buckets (`one-story-assets`, `newsletter-assets`, `community-media`) via **service role** on the server.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` is optional and not part of the current session model.
- **Implication:** Reader auth should not depend on enabling Supabase Auth dashboard settings unless a future phase deliberately migrates identity (not recommended now).

### 2.4 Middleware / proxy

- `src/proxy.ts` handles apex→www redirect, admin/community `x-pathname`, Mission Hub visitor cookie.
- **No global auth gate** in proxy. Admin protection is primarily `src/app/admin/layout.tsx` + per-route/action guards. Community uses its own layout/session patterns.
- ONE STORY public routes (`/one-story`, `/one-story/day/...`, `/one-story/parts/...`) are intentionally open.

### 2.5 Resend

- `RESEND_API_KEY` used for Mission Hub notifications, digests, some commerce/internal mail.
- Runtime guard `getOutboundEmailBlockReason()` blocks non-production sends unless explicitly opted in (`EMAIL_DELIVERY_MODE`, `EMAIL_ALLOW_REAL_RECIPIENTS`).
- Order/from domain conventions live in `LEGAL_CONFIG` / Mission Hub email config.
- **Passwordless auth emails are not present**; Resend is capable of delivering them once a dedicated ONE STORY from-address and templates are approved.

### 2.6 Subscriptions vs accounts

- Daily ONE STORY email subscription is **not implemented** as an account feature yet (landing reserves “future email subscription”).
- Mission Hub email prefs / suppressions are **community-scoped** and must stay independent of ONE STORY reader accounts and of future daily-devotion mailing lists.

### 2.7 Conflicts / coupling risks

| Risk | Why it matters |
|---|---|
| Shared `User.email` uniqueness | One email → one `User` row. Reader signup must define collision policy with admin/staff/community. |
| Shared JWT session cookie | One browser session carries `role`. Elevation bugs would be catastrophic. |
| `pages.signIn = "/admin/login"` | Auth.js default redirects must be overridden for reader flows. |
| Credentials authorize path | Must continue to **deny** `READER` (no password sign-in for readers). |
| Service-role Prisma | App DB access bypasses Postgres RLS; ownership must be enforced in application code (and optionally RLS as defense-in-depth if policies are later approved). |
| Logging | Mission Hub login logging emails outcomes; journal content must never enter similar logs. |

---

## 3. Recommended authentication architecture

### 3.1 Identity plane

```text
                    ┌──────────────────────────────────────┐
                    │         Auth.js (existing)           │
                    │  Credentials (ADMIN/STAFF/CUSTOMER)  │
                    │  Email magic link (READER + optional │
                    │    attach for existing users)         │
                    └───────────────┬──────────────────────┘
                                    │ JWT session
                                    ▼
                    ┌──────────────────────────────────────┐
                    │ Prisma User (shared table)           │
                    │ role: ADMIN | STAFF | CUSTOMER |     │
                    │       READER (new)                   │
                    └───────────────┬──────────────────────┘
                                    │ 1:1 optional
                                    ▼
                    ┌──────────────────────────────────────┐
                    │ OneStoryReaderProfile                │
                    │ (minimal; no password; journey prefs)│
                    └───────────────┬──────────────────────┘
                                    │ 1:N private data
                                    ▼
              journal / progress / bookmarks / preferences
```

### 3.2 Why extend Auth.js instead of isolating a second system

| Approach | Verdict |
|---|---|
| **Extend Auth.js + `READER` role + ONE STORY profile** | **Recommended.** Reuses battle-tested session cookies, secret management, and admin/community separation patterns already in production. |
| Separate Supabase Auth for readers | Rejected for Phase 4. Dual identity, dual session cookies, RLS complexity, and ops burden on a shared project. |
| Fully isolated reader User table + custom cookies | Strong isolation, but duplicates session crypto, CSRF patterns, and email verification; higher maintenance. Keep as fallback only if email-collision policy becomes intractable. |

### 3.3 Passwordless flow (proposed)

1. Reader enters email on `/one-story/sign-in` or `/one-story/account/create`.
2. Server creates a **single-use, expiring** token (Auth.js `VerificationToken` or dedicated `OneStoryAuthChallenge` table).
3. Resend sends a branded email with a link to `/one-story/auth/verify?token=…` (and optional short code).
4. Verify endpoint consumes token, creates/loads `User` + `OneStoryReaderProfile`, establishes JWT session with role **unchanged if already privileged**; **new users get `READER` only**.
5. Redirect to safe callback (`/one-story/journey` or requested path under `/one-story/…`).
6. Sign-out clears session via Auth.js `signOut` with reader-branded confirmation page.

**Properties:**

- No password, phone, address, or demographics required
- Token TTL recommendation: **15–30 minutes**, single-use, rate-limited per email/IP
- Cross-device: each successful magic link creates/refreshes JWT on that device (30-day session max, same as existing policy unless tightened for readers)

### 3.4 Account creation framing

Copy tone: invitation to **preserve a personal journey**, never a gate for Scripture/devotions.

Published content remains public without auth (current behavior preserved).

---

## 4. Role separation and privilege escalation prevention

### 4.1 New role

Add `READER` to `UserRole` (migration **requires approval**).

### 4.2 Hard rules (implementation phase)

1. **Magic-link signup** may create `User` with `role = READER` only.
2. **Magic-link sign-in** must **never** promote `READER` → `CUSTOMER`/`STAFF`/`ADMIN`.
3. If email already belongs to `ADMIN`/`STAFF`:
   - **Recommended policy:** allow sign-in via magic link **without changing role**, and optionally attach `OneStoryReaderProfile` so staff can use journaling personally; admin UI access remains role-gated as today.
   - Alternative (stricter): refuse reader signup for admin emails and require a different address — decide before implementation.
4. If email already belongs to `CUSTOMER`:
   - **Recommended:** attach `OneStoryReaderProfile` to existing user; keep `CUSTOMER` role; do not auto-join Mission Hub spaces or lists beyond what already exists.
5. Credentials provider: keep `canSignInWithCredentials` **false** for `READER` (readers have `passwordHash = null`).
6. All admin/API guards continue to use `isAdminRole` / `requireAdminOnlySession` — never “authenticated ⇒ trusted”.
7. Mission Hub membership continues to require `CUSTOMER` + `community_members` row; `READER` alone must not pass community member checks.
8. No admin UI for browsing journals (explicit product/security rule).

### 4.3 Authorization boundaries that could be affected

| Boundary | Guard today | Reader impact |
|---|---|---|
| `/admin/*` layout | session + `ADMIN`/`STAFF` | Must remain closed to `READER` |
| Recruit / donor data | `requireAdminOnlySession` | Unchanged |
| ONE STORY admin CMS | `requireAdminSession` / ADMIN\|STAFF API checks | Unchanged |
| Draft media/PDF routes | ADMIN\|STAFF | Unchanged; readers never see drafts |
| Mission Hub | `CUSTOMER` + member record | `READER` must not inherit |
| Commerce / Stripe admin | admin roles | Unchanged |
| Public ONE STORY | none | Unchanged (still free) |

### 4.4 Recommended helpers (future implementation)

```text
requireOneStoryReaderSession()  → { userId, readerProfileId } | null
assertJournalOwner(userId, entryId)
canAccessOneStoryJourney(session)  → boolean  // has OneStoryReaderProfile
isPrivilegedStaff(session)         → existing isAdminRole
```

Deny-by-default on all journal/progress mutations.

---

## 5. Proposed database schema (not applied)

### 5.1 Enum change

```prisma
enum UserRole {
  CUSTOMER
  STAFF
  ADMIN
  READER
}
```

### 5.2 Reader profile

```prisma
model OneStoryReaderProfile {
  id              String   @id @default(cuid())
  userId          String   @unique @map("user_id")
  displayName     String?  @map("display_name") // optional; not required at signup
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt       DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)
  deletedAt       DateTime? @map("deleted_at") @db.Timestamptz(6) // soft-delete grace optional

  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  journalEntries  OneStoryJournalEntry[]
  completions     OneStoryReadingCompletion[]
  bookmarks       OneStoryBookmark[]
  preferences     OneStoryReaderPreferences?

  @@map("one_story_reader_profiles")
}
```

Signup collects **email only** (plus implicit consent to account terms). `displayName` remains optional forever unless the reader sets it in settings.

### 5.3 Journal entries (Phase 4B+ persistence — schema prepared only)

```prisma
model OneStoryJournalEntry {
  id              String   @id @default(cuid())
  readerId        String   @map("reader_id")
  devotionId      String   @map("devotion_id")
  bodyCiphertext  String   @map("body_ciphertext") @db.Text  // or body if app encryption deferred
  bodyNonce       String?  @map("body_nonce")
  contentVersion  Int      @default(1) @map("content_version")
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt       DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)

  reader   OneStoryReaderProfile @relation(fields: [readerId], references: [id], onDelete: Cascade)
  devotion OneStoryDevotion      @relation(fields: [devotionId], references: [id], onDelete: Restrict)

  @@unique([readerId, devotionId])
  @@index([readerId, updatedAt(sort: Desc)])
  @@index([devotionId])
  @@map("one_story_journal_entries")
}
```

### 5.4 Progress, bookmarks, preferences

```prisma
model OneStoryReadingCompletion {
  id           String   @id @default(cuid())
  readerId     String   @map("reader_id")
  devotionId   String   @map("devotion_id")
  completedAt  DateTime @default(now()) @map("completed_at") @db.Timestamptz(6)

  reader   OneStoryReaderProfile @relation(fields: [readerId], references: [id], onDelete: Cascade)
  devotion OneStoryDevotion      @relation(fields: [devotionId], references: [id], onDelete: Cascade)

  @@unique([readerId, devotionId])
  @@index([readerId, completedAt(sort: Desc)])
  @@map("one_story_reading_completions")
}

model OneStoryBookmark {
  id         String   @id @default(cuid())
  readerId   String   @map("reader_id")
  devotionId String   @map("devotion_id")
  createdAt  DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  reader   OneStoryReaderProfile @relation(fields: [readerId], references: [id], onDelete: Cascade)
  devotion OneStoryDevotion      @relation(fields: [devotionId], references: [id], onDelete: Cascade)

  @@unique([readerId, devotionId])
  @@map("one_story_bookmarks")
}

model OneStoryReaderPreferences {
  readerId        String   @id @map("reader_id")
  readingSize     String?  @map("reading_size") // e.g. sm|md|lg — client hint only
  locale          String?  @default("en")
  updatedAt       DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)

  reader OneStoryReaderProfile @relation(fields: [readerId], references: [id], onDelete: Cascade)

  @@map("one_story_reader_preferences")
}
```

### 5.5 Auth challenge (if not solely using Auth.js VerificationToken)

```prisma
model OneStoryAuthChallenge {
  id           String   @id @default(cuid())
  email        String
  tokenHash    String   @unique @map("token_hash") // store hash only
  expiresAt    DateTime @map("expires_at") @db.Timestamptz(6)
  consumedAt   DateTime? @map("consumed_at") @db.Timestamptz(6)
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  requestIpHash String? @map("request_ip_hash")

  @@index([email, createdAt(sort: Desc)])
  @@map("one_story_auth_challenges")
}
```

### 5.6 Deletion behavior

| Action | Behavior |
|---|---|
| Delete account | Cascade delete profile → journal, completions, bookmarks, preferences; delete or anonymize `User` if role is `READER` and no other obligations |
| `CUSTOMER` with reader profile | Delete ONE STORY profile + private data only; keep Mission Hub user unless separately requested |
| `ADMIN`/`STAFF` with reader profile | Same as above for ONE STORY data; never delete staff user via reader “delete account” |
| Devotion deleted | Journal: `onDelete: Restrict` (prefer archive devotion over hard-delete while entries exist) or migrate to soft-deleted devotion references — **decide before 4B** |

Export-before-delete: offer Markdown/JSON export of the reader’s own journal in a later phase.

---

## 6. Journal privacy and security

### 6.1 Threat model (honest)

| Actor | What they can access under each model |
|---|---|
| Other readers | Must be blocked by ownership checks (all models) |
| App compromise (RCE / stolen service role) | Can read DB plaintext **unless** app-level or E2E encryption |
| Database admin / Supabase dashboard operator | Can read plaintext columns **unless** app-level or E2E encryption |
| Hosting logs / error trackers | Must be prevented by redaction policy (all models) |
| Staff using admin UI | **No journal browser** — product rule + code absence |

**Do not claim** journals are inaccessible to database administrators unless application-level or end-to-end encryption is actually implemented and keys are unavailable to those admins.

### 6.2 Encryption tradeoffs

| Model | Protects against | Does not protect against | Complexity |
|---|---|---|---|
| **Disk/volume encryption (Supabase/Postgres default at rest)** | Physical disk theft | Supabase operators, service role, SQL dumps, app bugs | Low (already typical) |
| **Application-level encryption (AES-GCM with server KEK)** | Casual DB browsing, many backup scrapes | Attacker with app secrets + DB; online app compromise | Medium — recommended baseline for Phase 4B |
| **End-to-end encryption (reader-held key)** | Server operators and app compromise (ciphertext only)** | Lost reader keys (data loss); poor UX on passwordless-only accounts | High — poor fit with magic-link-only unless wrapping keys via email or device passkeys |

**Recommendation for ONE STORY journals:**

1. **Phase 4B baseline:** Application-level encryption of `body` with a dedicated key (`ONE_STORY_JOURNAL_ENCRYPTION_KEY`), nonce per entry, encrypt/decrypt only in server actions scoped to the owning reader. Keys in Vercel env / KMS — **not** in DB.
2. Document clearly in privacy copy: journals are private from other users and are not used for marketing; operators with infrastructure access could theoretically access ciphertext keys if both systems are compromised.
3. Revisit passkey-wrapped E2E later if product requires stronger guarantees.

### 6.3 Operational controls (required regardless of encryption)

- Server-side `WHERE reader_id = session.readerId` on every read/write
- No admin list/search UI for journal bodies
- Never log request bodies for journal routes; scrub error reporting (Sentry/etc. if added)
- Analytics: event names only (`journal_saved`), **never** content or snippets
- Backups: follow Supabase retention; account deletion should delete rows so subsequent backups age out — document retention window honestly
- Prisma service role: treat as highly privileged; prefer narrow repository functions over ad-hoc `prisma.oneStoryJournalEntry.findMany()` in admin code

### 6.4 RLS

Because the app uses Prisma with a privileged DB URL, **RLS is defense-in-depth only** unless all access paths use constrained roles. Optional later: table RLS + a non-bypass role for reader-path queries. **Not required to start** if application ownership enforcement is rigorous and reviewed.

---

## 7. Authentication experience (UI/UX design)

Use ONE STORY tokens (Eternity `#141B22`, Parchment `#F4F0E8`, Ancient Gold `#B69A60`, Earth `#763B35`, Graphite `#343638`, Ash `#8D9398`) and editorial typography (Cinzel / Cormorant / Source Serif) — not generic SaaS cards/purple gradients.

| Screen | Route (proposed) | Notes |
|---|---|---|
| Sign in | `/one-story/sign-in` | Email only; link to create account; reminder that reading stays free |
| Create account | `/one-story/account/create` | Invitation framing; email only; link to sign-in |
| Check your email | `/one-story/auth/check-email` | No enumeration beyond generic copy |
| Verification success | `/one-story/auth/verified` | Then continue to journey or callback |
| Expired / invalid | `/one-story/auth/invalid` | Offer resend |
| Account settings | `/one-story/account` | Email display, sign out, delete, future export |
| Sign out | `/one-story/sign-out` | Confirm + return to `/one-story` |
| Delete account | `/one-story/account/delete` | Explicit confirm; explain journal erasure |

Auth pages should live under the ONE STORY visual root, not `/admin/login` or `/community/login`.

---

## 8. Proposed route structure

### 8.1 Reader-facing

```text
/one-story                          # public landing (unchanged)
/one-story/day/[day]                # public devotion (unchanged)
/one-story/parts/[slug]             # public part (unchanged)
/one-story/sign-in
/one-story/account/create
/one-story/auth/check-email
/one-story/auth/verify              # GET token consume
/one-story/auth/verified
/one-story/auth/invalid
/one-story/sign-out
/one-story/account                  # settings (auth required)
/one-story/account/delete
/one-story/journey                  # MY JOURNEY (auth + profile)
```

### 8.2 APIs (future)

```text
POST /api/one-story/auth/request-link
GET  /api/one-story/auth/verify
POST /api/one-story/account/delete
# Journal APIs deferred to Phase 4B+
```

### 8.3 Admin

No journal routes. Existing `/admin/one-story/*` remains staff-only CMS.

---

## 9. Subscription independence

| Behavior | Rule |
|---|---|
| Read without account | Allowed |
| Subscribe without account | Allowed (future list; separate table/provider) |
| Account without subscribe | Allowed; **default = not subscribed** |
| Account + subscribe | Allowed; explicit opt-in only |
| Auto-enroll newsletters / fundraising / Mission Hub digests | **Forbidden** on reader signup |

Implementation note: reader signup must not call Mission Hub notification preference writers or newsletter enrollment helpers.

---

## 10. Auth flow diagrams

### 10.1 Magic link request

```text
Reader → /one-story/sign-in (email)
      → POST request-link (rate limited)
      → Upsert challenge (hashed token, TTL)
      → Resend email (if outbound allowed)
      → /one-story/auth/check-email
```

### 10.2 Verify

```text
Reader → /one-story/auth/verify?token=…
      → Hash token, lookup challenge, check expiry/consumed
      → Find User by email
           ├─ none → create User(READER) + OneStoryReaderProfile
           ├─ exists without profile → create OneStoryReaderProfile
           └─ exists with profile → continue
      → Mark challenge consumed
      → Auth.js session JWT (id, role)
      → Redirect safe callback under /one-story
```

### 10.3 Delete account

```text
Reader → confirm delete
      → Verify session ownership
      → Delete OneStoryReaderProfile (cascade private data)
      → If role==READER and no other ties → delete User
      → signOut → /one-story
```

---

## 11. Environment variables (proposed)

| Variable | Purpose |
|---|---|
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | Existing session signing (required) |
| `RESEND_API_KEY` | Existing; used for magic links |
| `ONE_STORY_AUTH_EMAIL_FROM` | e.g. `ONE STORY <one-story@ziegsonamission.com>` (verified domain) |
| `ONE_STORY_AUTH_TOKEN_TTL_MINUTES` | Default `20` |
| `ONE_STORY_JOURNAL_ENCRYPTION_KEY` | Phase 4B+; 32-byte base64 key (not in 4A) |
| `EMAIL_DELIVERY_MODE` / `EMAIL_ALLOW_REAL_RECIPIENTS` / `ZOAM_ENV` | Existing outbound guards |

No new Supabase Auth keys required for the recommended design.

---

## 12. Resend integration requirements

1. Verified sending domain/address for ONE STORY auth (separate from orders/Mission Hub when practical).
2. Templates: magic link + optional code; plain-text alternative; no marketing footer CTAs that enroll lists.
3. Honor `getOutboundEmailBlockReason()` in non-production.
4. Log **delivery metadata only** (message id, template name, hashed email) — never token plaintext after send preparation.
5. Bounce/complaint handling: prefer suppression for auth-send retries; do not create marketing suppressions that block unrelated mail without design review.

---

## 13. Required Supabase / Auth.js configuration changes (approval required)

### 13.1 Supabase dashboard

| Change | Needed for recommended design? |
|---|---|
| Enable Supabase Auth providers | **No** |
| Storage policy changes | **No** for reader auth (journals in Postgres) |
| Postgres migration for new tables/enum | **Yes** (explicit approval) |

### 13.2 Auth.js application config (implementation phase)

- Add email/magic-link provider or custom credential-less verify route that establishes session
- Set reader-aware `pages` entries (do not send readers to `/admin/login`)
- Keep Credentials provider restricted via `canSignInWithCredentials`
- Extend session typing with role including `READER`

### 13.3 Shared DB caution

Migrations run against the **shared production-capable database**. Use the existing migrate guards / explicit approval workflow. Prefer expand-contract migrations; backup/rollback plan below.

---

## 14. Migration and rollback plan (for approval — not executed)

### 14.1 Forward

1. Add `READER` to `UserRole` enum (Postgres `ALTER TYPE … ADD VALUE` — note: enum adds are tricky to roll back).
2. Create ONE STORY reader tables (profile, challenges; journal/progress tables may ship in 4B with same approval package or split).
3. Deploy application build that understands `READER` **before** enabling public signup routes (feature flag `ONE_STORY_READER_AUTH_ENABLED`).
4. Enable magic-link routes when email from-address verified.

### 14.2 Rollback

1. Feature-flag off reader auth routes (immediate).
2. Stop issuing challenges; expire outstanding tokens.
3. Tables can remain empty/unused; dropping enum value `READER` is **hard** on Postgres — avoid removing once added; instead leave unused.
4. If must purge test readers: delete `OneStoryReaderProfile` rows and `User` where `role = READER` (only with explicit approval).

---

## 15. Security testing plan (implementation phase)

| Test | Expectation |
|---|---|
| `READER` session hits `/admin` | Denied / redirect login; no CMS data |
| `READER` calls admin ONE STORY APIs | 401/404 |
| `READER` cannot Credentials password login | Rejected |
| Magic link reuse | Second use fails |
| Expired token | Invalid page |
| Email enumeration | Generic check-email response |
| Journal GET/PUT as user B on user A id | Denied |
| Admin UI journal search | Does not exist |
| Signup does not enroll Mission Hub/newsletter | Pref rows unchanged |
| Rate limit link requests | Throttle per email/IP |
| CSRF on delete account | Protected |
| Safe callback URL | Reject open redirects |
| Logs on journal save | No body content |

---

## 16. Decisions requiring explicit approval before Phase 4B implementation

1. **Proceed with Auth.js extension + `READER` role** (recommended) vs isolated identity system.
2. **Email collision policy** for existing `ADMIN`/`STAFF`/`CUSTOMER` addresses.
3. **Apply shared-DB migration** adding `READER` + reader tables (timing: 4A schema-only prep vs 4B).
4. **Resend from-address** for ONE STORY auth and domain verification.
5. **Journal encryption baseline** (app-level AES-GCM in 4B vs plaintext + disk encryption only — not recommended).
6. **Feature flag** and production enablement window.
7. Confirm **no Supabase Auth** enablement.

---

## 17. Phase 4A non-goals (confirmed)

- No migrations applied
- No Supabase Auth setting changes
- No storage policy changes
- No reader accounts created
- No authentication emails sent
- No journal persistence
- No publishing of devotionals
- No changes to existing auth runtime behavior
- No commit / push / deploy for this planning phase

---

## 18. Independent domain implications (Phase 3F)

ONE STORY will be served on a dedicated public origin (see `docs/one-story-standalone-architecture.md`). Reader auth must:

- Generate magic links only from `ONE_STORY_PUBLIC_ORIGIN` (never from untrusted Host headers)
- Use a **reader-specific session cookie** scoped to the ONE STORY host (do not share admin cookies across domains)
- Keep admin Credentials auth exclusively on the ZOAM host
- Reject callbacks into `/admin` or other ZOAM privileged paths

Domain decisions from Phase 3F/3G are live (`onestoryjourney.com`). Reader auth link generation uses `ONE_STORY_PUBLIC_ORIGIN` only.

## 19. Phase 4B / next approvals

**Phase 4B (local):** Magic-link auth + isolated `OneStoryReader` + account / My Journey shells — **complete locally**, feature-flagged off in production. Migration prepared, not applied. No real emails in this phase.

**Owner approvals still required before production:**

1. Apply `20261127010000_add_one_story_readers` migration
2. Set Production env: `ONE_STORY_READER_AUTH_ENABLED=1` (+ optional public nav flag), confirm `ONE_STORY_PUBLIC_ORIGIN`, `ONE_STORY_AUTH_FROM`, `ONE_STORY_RESEND_API_KEY`
3. Enable real auth email delivery (leave `ONE_STORY_EMAIL_DELIVERY_MODE` unset / non-mock only after approval)
4. Commit / push / deploy of 4B code

**Phase 4C+:** Encrypted journaling, progress, bookmarks, daily email subscription (separate consent).
