# ONE STORY — Future reader accounts

**Phase 4B–4D status:** Reader auth, encrypted journaling, and MY JOURNEY (progress/bookmarks/dashboard) are implemented locally behind feature flags (default off). Migrations prepared, **not applied**. See `docs/one-story-phase-4b1-activation-plan.md`, `docs/one-story-journal-encryption.md`, and `docs/one-story-phase-4d-journey.md`.

## Current authentication (inspection summary)

- **Admin / staff:** NextAuth Credentials (`src/auth.ts`) with `User.role` `ADMIN` | `STAFF`; gated by `requireAdminSession` / `requireAdminOnlySession`.
- **Mission Hub members:** Same Credentials provider; `CUSTOMER` role via `canSignInWithCredentials`; community profile on `CommunityMemberRecord`.
- **Session:** JWT strategy, httpOnly cookies, shared `AUTH_SECRET` for ZOAM privileged users.
- **ONE STORY readers (Phase 4B):** **Isolated** `OneStoryReader` identity + host-only `os_reader_session` cookie. **Not** Auth.js `User` / `READER` role on the shared user table — shared JWT cookies cannot safely isolate passwordless magic links from privileged accounts.

## Recommended architecture (updated in 4B)

1. **Passwordless email magic links** for readers (`/api/one-story/auth/*`), scoped to reader routes (`/sign-in`, `/account`, `/journey`).
2. **Identity isolation:** `OneStoryReader` + `OneStoryReaderAuthChallenge` tables. Privileged ZOAM emails (`ADMIN` / `STAFF` / `CUSTOMER`) never receive working magic links; no merge, no role change, no Auth.js session for readers.
3. **Data model:**
   - `one_story_journal_entries` — prepared in 4C (AES-256-GCM ciphertext, nonce, auth tag, key version, revision)
   - `one_story_day_completions` — future
   - `one_story_bookmarks` — future
   - Optional `one_story_email_subscriptions` — separate consent; never auto-opt-in on account/journal
4. **Authorization:** every journal query filtered by authenticated `OneStoryReader` session id; never grant ZOAM capabilities; no admin journal browser.
5. **MY JOURNEY:** `listJournalEntriesForReader` is reusable for the future dashboard (history, export, delete-all). Encrypted search must not create plaintext DB indexes — decrypt-in-process for the owning reader or client-side search after decrypt.
6. **Email:** dedicated Resend; no journal content in any email.

## Journal encryption (Phase 4C)

AES-256-GCM application-level encryption is implemented. See `docs/one-story-journal-encryption.md`.

**Honesty:** this is **not** end-to-end encryption. Operators with app keys + DB access can decrypt. Never claim absolute privacy beyond that.

## Privacy & security implications

| Risk | Mitigation |
|---|---|
| DB admins / backups can read journal plaintext | Encrypt at rest (app-level AEAD); minimize backup retention; access logging; DPA with host |
| Logs / error reporters leaking body text | Never log journal bodies; scrub APM payloads |
| Admin tooling browsing journals | No admin UI for reading journals; support tooling requires explicit break-glass + audit |
| Fundraising / profiling temptation | Product policy + code comments + access controls: journal content forbidden for marketing/ministry metrics |
| Deletion limits | Soft-delete + hard-delete job; export-before-delete; document legal retention if any |
| Shared devices | Clear “You’re signed in” UI; sign-out CTA; host-only cookies |
| Privileged email collision | Block magic links; generic HTTP response; notice email without login token |

## Non-goals for reader accounts

- Journal content for fundraising, marketing, ministry evaluation, or audience profiling
- Gamification (streaks, leaderboards, badges)
- Requiring an account to **read** published devotionals (access remains free)
- Automatic subscription to daily devotionals, fundraising, newsletters, or marketing on account creation
