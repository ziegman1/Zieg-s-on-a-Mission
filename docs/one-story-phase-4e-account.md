# ONE STORY Phase 4E — Account Management, Export & Data Ownership

Local implementation complete. **Do not apply migrations, commit, push, deploy, or enable production flags** without owner approval.

## Feature flags (default off)

| Variable | Purpose |
|---|---|
| `ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED` | Server gate for profile, sessions, email change, export, deletion |
| `ONE_STORY_ACCOUNT_PERSISTENCE_MODE` | `mock` \| `database` (tests default mock) |
| Reused | `ONE_STORY_READER_AUTH_ENABLED`, journal + journey flags/keys |

Production personal feature flags must remain disabled.

## Architecture

- Identity: isolated `OneStoryReader` + revocable `OneStoryReaderSession` (14-day absolute lifetime).
- Fresh-auth window (~15 minutes via `freshUntil`) required for email change, full journal export, complete data export, and account deletion.
- Email change: `OneStoryReaderEmailChangeChallenge` (hashed token). New address verified; previous address notified. No ZOAM User linking/merging.
- Journal export: decrypt in-process for the authenticated owner only → PDF (custom in-memory builder), Markdown, or JSON.
- Complete data export: versioned JSON `one-story.personal-data-export` v1.0.0 (account, journal, progress, bookmarks, session metadata). Excludes secrets/tokens/keys.
- Deletion: transactional remove of reader-owned rows; challenges marked consumed; sessions revoked. Never touches ZOAM commerce/users or devotion content.
- Future daily email subscriptions: separate consent boundary (`ACCOUNT_DELETION_EMAIL_SUBSCRIPTION_NOTE`).

## PDF approach

`src/lib/one-story/account/export/pdf.ts` builds PDFs in-process with **pdf-lib** and an embedded OFL **Noto Sans** font (`src/lib/one-story/account/export/fonts/`). No third-party PDF SaaS and no journal text egress. Branding uses the ONE STORY parchment / eternity / ancient gold palette, page numbers, and multi-page wrapping. Unicode (accented Latin, Greek, Cyrillic, and other glyphs covered by Noto Sans) is preserved without ASCII `?` substitution.

## Export privacy safeguards

- Session-derived reader identity only
- `Cache-Control: private, no-store`
- Attachment downloads (no permanent public URLs; not emailed)
- Rate limits via existing durable reader-auth rate buckets
- Transparent segmented export when entry count exceeds `ONE_STORY_EXPORT_MAX_ENTRIES` (2000)
- Never logs journal plaintext

## Prepared migration (not applied)

`prisma/migrations/20261127050000_add_one_story_account_management/migration.sql`

- Adds `last_seen_at`, `fresh_until`, `user_agent_hint` on sessions
- Creates `one_story_reader_email_change_challenges`
- Documents that journal/progress/bookmark `devotionId` columns are **not** FKs to devotionals (archive-safe)

## Local preview

- `/admin/one-story/preview/account` — fictional scenarios: default, empty, large, export-failure, expired-session
- Preview APIs under `/api/one-story/account/preview/*` (admin-only, mock store)

## Privacy

Draft copy published on `/one-story/privacy` (and standalone `/privacy`) for owner review — distinguishes server-side vs end-to-end encryption and states backup limitations honestly.

## Deletion / backup limitations

Application DB deletion does **not** claim immediate purge from infrastructure backups or operational logs.
