# ONE STORY storage (private multimedia)

ONE STORY assets use a dedicated private Supabase bucket: **`one-story-assets`**.

They do **not** use `newsletter-assets` or `community-media`. Those buckets and policies remain unchanged.

## Object classes

| Asset | Path pattern | App route | Max size | Formats |
|---|---|---|---|---|
| Daily devotion PDF | `one-story/devotions/{id}/{uuid}.pdf` | `/api/one-story/pdf/[devotionId]` | 20 MB | PDF |
| Complete part book PDF | `one-story/parts/{id}/book.pdf` | `/api/one-story/media/book/[partId]` | 80 MB | PDF |
| Cover artwork | `one-story/parts/{id}/cover-{uuid}.{ext}` | `/api/one-story/media/cover/[partId]` | 8 MB | JPEG, PNG, WebP |
| Audio | `one-story/parts/{id}/audio.{ext}` | `/api/one-story/media/audio/[partId]` | 40 MB | MP3, M4A/AAC, WAV, OGG |
| Part media metadata | `one-story/parts/{id}/media-meta.json` | (server only) | small | JSON |

External audio URLs and YouTube music video URLs may also be stored on the part row (`audio_url`, `music_video_url`) without uploading files.

## Access model

| State | Who can download | How |
|---|---|---|
| Published part/devotion with asset | Anyone (no account) | Authorized `/api/one-story/...` routes |
| Draft / archived / unpublished | ADMIN or STAFF only | Same routes (404 for anonymous) |
| Missing path / missing object | Nobody | 404 |

Unpublishing immediately stops anonymous downloads because authorization is checked on every request. Storage object paths are never exposed as public URLs.

Admin uploads:

- `/api/admin/upload-one-story-document` — single daily PDF
- `/api/admin/one-story/upload-cover`
- `/api/admin/one-story/upload-audio`
- `/api/admin/one-story/upload-book`
- `/api/admin/one-story/bulk-pdf/preview` + `/commit` — `day-001.pdf` … matching

## Development setup (dashboard / SQL)

1. Ensure `.env.local` points at the **development** Supabase project (`docs/environment-isolation.md`).
2. In the **dev** SQL Editor, run `supabase/storage/one-story-assets-policies.sql` **only after approval** for that environment.
3. Confirm `SUPABASE_SERVICE_ROLE_KEY` is the legacy service_role JWT for the **dev** project.
4. Optional DB columns for media metadata are prepared in `docs/one-story-phase-3e-prepared-migration.sql` and are **not** applied in Phase 3E.

### Exact SQL to review

Use the contents of `supabase/storage/one-story-assets-policies.sql`:

- Creates/updates private bucket `one-story-assets`
- `file_size_limit = 83886080` (80 MB)
- Allowed MIME types: PDF, JSON, JPEG/PNG/WebP, common audio types
- Drops any accidental public-read policy
- Relies on service role (no anon policies)

## Production (shared Supabase)

Applied (2026-11-27, owner authorized): private **`one-story-assets`** exists (`public=false`, 80 MB). `newsletter-assets` / `community-media` unchanged.

Authorization brief + verification: `docs/one-story-storage-authorization.md`.  
SQL: `supabase/storage/one-story-assets-policies.sql` (idempotent; safe to re-run).

## Preview URLs (authenticated staff)

While content remains draft, staff can preview configured media via:

- `/admin/one-story/preview`
- `/admin/one-story/preview/parts/[slug]`
- `/admin/one-story/preview/day/[day]`
- Media routes themselves (staff session required when unpublished)

## Unaffected systems

- Newsletter Builder → `newsletter-assets`
- Mission Hub media → `community-media`
- Merch images → Vercel Blob
