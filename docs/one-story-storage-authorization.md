# ONE STORY storage — authorization brief (not applied)

**Date:** 2026-11-27  
**Project:** shared production Supabase `ejzjzezrqhghoprdrtxt.supabase.co`  
**Status:** SQL **applied** 2026-11-27 (owner authorized). Post-apply verification passed.

---

## 1. Bucket existence (live probe)

| Bucket | Exists | Public | Notes |
|---|---|---|---|
| `one-story-assets` | **No** | — | Missing — root cause of Part I multimedia upload / config error |
| `newsletter-assets` | Yes | **true** | Unchanged; Newsletter Builder |
| `community-media` | Yes | **true** | Unchanged; Mission Hub (already allows M4A MIME variants) |

Admin uploads target **`one-story-assets` only**. Until that bucket exists, cover / audio / book PDF / day PDF uploads fail with a storage configuration / bucket-not-found error.

---

## 2. Required configuration (exact)

Apply **only** `supabase/storage/one-story-assets-policies.sql` in the Supabase SQL Editor after owner approval.

| Setting | Required value |
|---|---|
| Bucket id / name | `one-story-assets` |
| `public` | **`false`** (private) |
| `file_size_limit` | **83886080** (80 MB) |
| Anon / authenticated policies | **None** (service role only) |
| Accidental public-read policy | Drop `one_story_assets_public_read` if present |

### Allowed MIME types (bucket)

`application/pdf`, `application/json`, `image/jpeg`, `image/png`, `image/webp`, `audio/mpeg`, `audio/mp4`, `audio/m4a`, `audio/x-m4a`, `audio/aac`, `audio/wav`, `audio/x-wav`, `audio/ogg`

### App-enforced limits (unchanged; stricter than bucket)

| Asset | Path | App max | Formats |
|---|---|---|---|
| Cover | `one-story/parts/{id}/cover-{uuid}.{ext}` | **8 MB** | JPEG, PNG, WebP |
| Audio | `one-story/parts/{id}/audio.{ext}` | **40 MB** | MP3, **M4A/AAC**, WAV, OGG |
| Book PDF | `one-story/parts/{id}/book.pdf` | **80 MB** | PDF |
| Day PDF | `one-story/devotions/{id}/{uuid}.pdf` | **20 MB** | PDF |
| Media meta | `one-story/parts/{id}/media-meta.json` | small | JSON |

Delivery routes (never public storage URLs):

- Cover → `/api/one-story/media/cover/[partId]`
- Audio → `/api/one-story/media/audio/[partId]`
- Book → `/api/one-story/media/book/[partId]`
- Day PDF → `/api/one-story/pdf/[devotionId]`

---

## 3. M4A support

| Layer | Status |
|---|---|
| Admin file picker | Accepts `.m4a` / `audio/mp4` / `audio/x-m4a` |
| App MIME allowlist | Includes `audio/mp4`, `audio/m4a`, `audio/x-m4a`, `audio/aac` (local prep added `audio/m4a`) |
| App size limit | **40 MB** |
| Prepared bucket MIME | Includes `audio/mp4`, `audio/m4a`, `audio/x-m4a`, `audio/aac` |
| Stored path | `one-story/parts/{id}/audio.m4a` |

---

## 4. Draft vs published access

| Part / devotion status | Anonymous | ADMIN / STAFF |
|---|---|---|
| `PUBLISHED` | Allowed via app routes (no account) | Allowed |
| `DRAFT` / `ARCHIVED` | **404** | Allowed |
| Direct Supabase object URL | Denied (private bucket, no public policy) | N/A — use service role server-side |

Authorization is re-checked on every request (`canAccessOneStoryMedia`). Unpublishing stops anonymous access immediately.

---

## 5. Ministry storage isolation

Prepared SQL touches **only** `one-story-assets`.

- Does **not** `UPDATE` or drop policies on `newsletter-assets` or `community-media`
- Does **not** change their `public`, size, or MIME settings  
- ONE STORY never uploads into those buckets

---

## 6. Application result (2026-11-27)

Owner authorized; SQL applied via `prisma db execute` against shared production (`ejzjzezrqhghoprdrtxt`). Re-run succeeded (idempotent).

| Check | Result |
|---|---|
| Bucket exists | **Yes** `one-story-assets` |
| Private | **`public = false`** |
| Size limit | **83886080** (80 MB) accepted by Storage |
| Required MIME types | **All present** (incl. `audio/mp4`, `audio/m4a`, `audio/x-m4a`) |
| Object policies for this bucket | **None** (service role only) |
| Direct public/authenticated URL without auth | **Denied** (HTTP 400) |
| Service-role upload JPEG / M4A / PDF / JSON | **OK** (probe objects removed) |
| `newsletter-assets` / `community-media` | **Unchanged** (public read policies intact) |
| Part `where-are-you` | Remains **DRAFT**; anonymous media routes return not found |
| Audio Range / seeking | Implemented on `/api/one-story/media/audio/[partId]` (`Accept-Ranges`, `206`) |
| Admin error copy | Local fix: ONE STORY mapper no longer mentions `newsletter-assets` |

**You can retry uploading Part I cover artwork and M4A audio in the admin Multimedia panel now** (local app with current code + shared bucket). Production admin UI still needs a deploy for the error-message fix only; uploads themselves use the live bucket immediately.

---

## 7. Out of scope / unchanged

- No Prisma migrations  
- No Vercel env changes required for this bucket create (service role already used for newsletter)  
- No DNS / deploy / commit required to create the bucket  
- All 42 Part I devotionals remain **DRAFT**
