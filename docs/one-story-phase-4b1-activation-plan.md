# ONE STORY — Phase 4B.1 Activation & Migration Plan

**Status:** Prepared locally. Do not execute until owner approval.  
**Public auth remains disabled** until the complete reader experience is ready.

---

## Architectural decisions (4B.1)

| Topic | Decision |
|---|---|
| Identity | Isolated `OneStoryReader` (not `UserRole.READER`) |
| Same email as ZOAM | **Allowed** — no merge, no shared session, no inherited roles |
| Collision emails | **Removed** — unnecessary under isolation |
| Signing secret | **Mandatory** `ONE_STORY_READER_AUTH_SECRET` (≥32 chars, ≠ `AUTH_SECRET`) |
| Rate limits | Durable Postgres buckets (`one_story_reader_auth_rate_buckets`) |
| Sessions | Server-side rows + signed host-only cookie (`v:2` + `sid`); **14-day** absolute TTL |
| CSRF | Trusted `Origin` / `Referer` allowlist (ONE STORY + ZOAM origins) |

### Session lifetime rationale

**14 days absolute**, renewed only by a fresh magic link (no sliding refresh). Shorter than ZOAM admin (30d) because reader sessions are personal devotion spaces often used on shared/family devices. Sign-out revokes the server-side session row immediately.

---

## Prepared migration

**File:** `prisma/migrations/20261127010000_add_one_story_readers/migration.sql`  
(Unapplied; expanded in 4B.1 to include sessions + rate buckets.)

**Additive tables only:**

- `one_story_readers`
- `one_story_reader_sessions` (FK → readers, `ON DELETE CASCADE`)
- `one_story_reader_auth_challenges`
- `one_story_reader_auth_rate_buckets`

**No** changes to `User`, Auth.js tables, Mission Hub, commerce, or existing ONE STORY content tables.  
**No** destructive SQL. Indexes/constraints as in migration file. App uses service-role Prisma; no new public Supabase grants.

### Migration execution plan (owner-approved only)

1. Confirm Production backup / Supabase PITR window is acceptable.
2. Set `ALLOW_PRODUCTION_MIGRATE=1` and use the existing production migrate script path (`db:migrate:deploy:production` / project convention).
3. Run migrate deploy against Production `DIRECT_URL` only (not the pooler).
4. Verify:

```sql
SELECT tablename FROM pg_tables
WHERE tablename LIKE 'one_story_reader%';
-- expect: one_story_readers, one_story_reader_sessions,
--         one_story_reader_auth_challenges, one_story_reader_auth_rate_buckets
```

5. Confirm `User` row counts unchanged; spot-check admin login still works.
6. Leave `ONE_STORY_READER_AUTH_ENABLED` unset/`0`.

**Do not** run migrate, db push, or seed from this phase’s local implementation.

---

## Staged production activation

### Stage 1 — Dedicated secret (no auth enablement)

1. Locally generate a **new** secret (does not read existing secrets):

```bash
node scripts/generate-one-story-reader-auth-secret.mjs
```

2. Vercel → Project → Settings → Environment Variables → **Production**:
   - `ONE_STORY_READER_AUTH_SECRET` = paste generated value  
   - Confirm already present: `ONE_STORY_RESEND_API_KEY`, `ONE_STORY_AUTH_FROM`, `ONE_STORY_EMAIL_FROM`, `ONE_STORY_PUBLIC_ORIGIN`
   - Keep `ONE_STORY_READER_AUTH_ENABLED` = `0` (or unset)
   - Keep `NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED` unset/`0`
   - Do **not** set real email delivery yet; prefer mock/block until Stage 6

3. Redeploy **or** wait for next deploy so the secret is available (auth still off).

### Stage 2 — Database migration

Owner approval → execute migration plan above → verify tables.

### Stage 3 — Deploy 4B/4B.1 code with auth disabled

Commit/push/deploy (separate approval). Confirm live site still shows prelaunch / “coming later” for accounts. No public sign-in.

### Stage 4 — Production regression (auth off)

- Homepage / SEO / host isolation
- Draft devotion confidentiality (unpublished still staff-only)
- ZOAM admin + community login
- Commerce smoke (if applicable)

### Stage 5 — Restricted owner-only auth testing

1. Set `ONE_STORY_READER_AUTH_ENABLED=1` in Production (and optionally preview)
2. Keep `NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED=0` so nav does not advertise Sign In publicly
3. Hit `/sign-in` directly as owner
4. Use **mock** or explicitly approved test recipient only

### Stage 6 — Real test emails (explicit approval)

1. Ensure `ONE_STORY_EMAIL_DELIVERY_MODE` is not `mock` in Production
2. Confirm non-production safeguards do not block Production
3. Send magic links only to owner-controlled addresses
4. Verify: request → email → confirm POST → session → sign-out revocation → replay rejected

### Stage 7 — Public reader account activation (later)

Only when journaling/progress UX is ready enough to expose:

1. `NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED=1`
2. Messaging QA on mobile/desktop
3. Monitor rate-limit table growth / cleanup

Until Stage 7, unfinished journey features must not be marketed as available.

---

## Required environment variables

| Variable | Required for auth | Notes |
|---|---|---|
| `ONE_STORY_READER_AUTH_ENABLED` | Yes (`1`) | Default off |
| `ONE_STORY_READER_AUTH_SECRET` | Yes | Dedicated; ≥32 chars; ≠ AUTH_SECRET |
| `ONE_STORY_PUBLIC_ORIGIN` | Yes | Trusted link origin |
| `ONE_STORY_RESEND_API_KEY` | Yes (real mail) | Never ZOAM key |
| `ONE_STORY_AUTH_FROM` | Yes (real mail) | accounts@… |
| `NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED` | Nav only | Keep `0` until Stage 7 |
| `ONE_STORY_EMAIL_DELIVERY_MODE` | Local/tests | `mock` until Stage 6 |

---

## Owner approvals still required

1. Migration execution (Stage 2)
2. Commit / push / deploy of 4B.1 code (Stage 3)
3. Setting `ONE_STORY_READER_AUTH_SECRET` in Vercel (Stage 1)
4. Enabling auth flag for owner testing (Stage 5)
5. Real email sends (Stage 6)
6. Public activation (Stage 7)
