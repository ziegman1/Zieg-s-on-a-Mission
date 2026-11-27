# ONE STORY — Media & Publication Readiness

Platform support is ready. **Do not invent media URLs or placeholder artwork.** Owner provides final assets.

## Admin capability checklist

| Asset | Supported | Location |
|---|---|---|
| Part cover artwork | Yes | Admin → Parts → Multimedia → Cover (`upload-cover`) |
| Original song (upload) | Yes | Same panel → Audio (`upload-audio`) |
| External audio URL | Yes | Part editor “External audio URL” |
| Music video (YouTube) | Yes | Part editor “Music video URL” |
| Part book PDF | Yes | Multimedia → Complete part book (`upload-book`) |
| Individual day PDFs | Yes | Devotion editor + bulk `day-001.pdf` commit |
| Default OG / Twitter image | Env only | `ONE_STORY_DEFAULT_OG_IMAGE_URL` (no admin upload UI) |
| Part OG image | Derived | Uses part cover when available |

Private bucket: `one-story-assets`. Delivery via authorized routes (`/api/one-story/media/*`, `/api/one-story/pdf/[devotionId]`). Draft/archived assets are not anonymously reachable.

## Recommended owner specs

### Part cover
- **Formats:** JPEG, PNG, or WebP · **Max:** 8 MB  
- **Square (music):** 3000×3000 (min useful 1400×1400)  
- **Portrait:** 2000×3000 (2:3) or 1600×2400  
- Upload in Parts → Multimedia; set alt text + aspect  

### Default social sharing image
- **Format:** JPEG or PNG · **Size:** **1200×630** (1.91:1)  
- Host a real HTTPS URL, then set `ONE_STORY_DEFAULT_OG_IMAGE_URL`  
- Omit the env var rather than inventing a URL  

### Song audio
- **Preferred:** MP3 · also M4A/AAC/WAV/OGG · **Max:** 40 MB  
- Or paste an external https listen URL (do not invent)  

### Music video
- YouTube URL only · optional · do not invent IDs  

### PDFs
- Part book: PDF ≤ 80 MB  
- Day PDF: PDF ≤ 20 MB each · filenames `day-001.pdf` for bulk  

## Production storage

**Applied 2026-11-27:** private bucket `one-story-assets` exists on shared Supabase (`public=false`, 80 MB). Ministry buckets unchanged. See `docs/one-story-storage-authorization.md`.
