# ONE STORY — Future reader accounts (planning only)

This document is architectural guidance for a later phase. **No schema or auth changes ship with Phase 3D.**

## Current authentication (inspection summary)

- **Admin / staff:** NextAuth Credentials (`src/auth.ts`) with `User.role` `ADMIN` | `STAFF`; gated by `requireAdminSession` / `requireAdminOnlySession`.
- **Mission Hub members:** Same Credentials provider; `CUSTOMER` role via `canSignInWithCredentials`; community profile on `CommunityMemberRecord`.
- **Session:** JWT strategy, httpOnly cookies, shared `AUTH_SECRET`.
- **Implication:** ONE STORY reader journaling must **not** reuse admin privileges. Prefer a dedicated reader identity surface (passwordless) that never elevates to `ADMIN`/`STAFF`.

## Recommended architecture

1. **Passwordless email magic links / OTPs** for readers (separate NextAuth provider or Auth.js Email provider), scoped to reader routes (`/one-story/journey`, journal APIs).
2. **Role isolation:** e.g. `CUSTOMER` or a dedicated `READER` role with **zero** admin route access. Admin sessions must not auto-grant journal APIs beyond the user’s own rows.
3. **Data model (future migration):**
   - `one_story_journal_entries` — `userId`, `devotionId`, `body`, `updatedAt`, soft-delete
   - `one_story_day_completions` — `userId`, `devotionId`, `completedAt` (independent of journal)
   - `one_story_bookmarks` — `userId`, `devotionId`
   - Optional `one_story_email_subscriptions` — separate consent from Mission Hub / marketing
4. **Authorization:** every query filtered by `session.user.id`; RLS on Supabase if readers ever use the anon key (prefer server-only Prisma with service role never exposed).
5. **Sync:** server-authoritative store for cross-device; optional offline draft buffer in IndexedDB that syncs on reconnect — never treat local-only as the source of truth for export/deletion.
6. **Email:** independent double opt-in for daily devotionals; unsubscribe tokens; no coupling to journal content.

## Privacy & security implications

| Risk | Mitigation |
|---|---|
| DB admins / backups can read journal plaintext | Encrypt at rest (app-level or column encryption); minimize backup retention; access logging; DPA with host |
| Logs / error reporters leaking body text | Never log journal bodies; scrub APM payloads |
| Admin tooling browsing journals | No admin UI for reading journals; support tooling requires explicit break-glass + audit |
| Fundraising / profiling temptation | Product policy + code comments + access controls: journal content forbidden for marketing/ministry metrics |
| Deletion limits | Soft-delete + hard-delete job; export-before-delete; document legal retention if any |
| Shared devices | Short session TTL for readers; clear UI “You’re signed in”; sign-out on shared computers |

## Non-goals for reader accounts

- Journal content for fundraising, marketing, ministry evaluation, or audience profiling
- Gamification (streaks, leaderboards, badges)
- Requiring an account to **read** published devotionals (access remains free)
