# ONE STORY Phase 5C — Editorial Daily Devotional Email Design

Local implementation complete. Production personal/subscription/delivery flags remain **off**. Do not send real emails, change live Resend settings, apply migrations, commit, push, or deploy without owner approval.

## Design system

| Token | Value |
|---|---|
| Eternity | `#141B22` (header / footer / primary CTA) |
| Parchment | `#F4F0E8` (reading column) |
| Ancient Gold | `#B69A60` (dividers, accents) |
| Earth | `#763B35` (section labels) |
| Graphite / Ash | `#343638` / `#8D9398` |

**Typography (email):** web fonts are not required. Fallback stacks approximate Cinzel (display), Cormorant (title), Source Serif 4 (body), Inter (labels).

**Layout:** centered ~620px column; table + inline CSS; light-only `color-scheme` hint; mobile media query for thought/body sizes.

## Envelope

- **From name:** ONE STORY (via `ONE_STORY_EMAIL_FROM`)
- **Subject:** `Day 001 | Before the Beginning` (zero-padded day + original title)
- **Preview text:** original THE THOUGHT (whitespace-normalized; soft truncate)
- **Reply-To:** `support@onestoryjourney.com` (`ONE_STORY_EMAIL_REPLY_TO`; code default if unset)
- Never falls back to ZOAM credentials

## Structure

Header (Eternity): ONE STORY → A JOURNEY THROUGH SCRIPTURE → PART {Roman} → part title → DAY NNN → title  

Body (Parchment): THE LYRICS → **THE THOUGHT** (primary emphasis) → THE SCRIPTURE → THE REFLECTION → THE RESPONSE → MY RESPONSE → THE PRAYER → website + optional multimedia  

Footer (Eternity): tagline, why you’re receiving this, Manage / Unsubscribe / site / Privacy, optional mailing address

## Shared renderer

Production delivery and admin preview use the same module:

- `src/lib/one-story/email/devotion-email.ts`
- Re-exported from `src/lib/one-story/delivery/renderer.ts`

Transactional chrome: `src/lib/one-story/email/transactional.ts` (confirm, manage, magic link, email change, security).

## Privacy / tracking

- No tracking pixels or third-party ad scripts in templates
- Resend open/click tracking is **domain-level** and **disabled by default**
- Keep disabled for the ONE STORY sending domain: Dashboard → Domains → Configuration, or `PATCH /domains/:id` with `open_tracking: false`, `click_tracking: false`
- Do not change live Resend settings in this phase
- Manage/unsubscribe links use purpose-scoped tokens; Referrer-Policy: no-referrer on sends

## HTML size audit (Part I, read-only)

Audited all **42** imported Part I drafts locally:

| Metric | Result |
|---|---|
| Largest HTML | Day 009 ≈ **18.8 KB** |
| Smallest | Day 034 ≈ **16.1 KB** |
| Gmail clip (~102 KB) | **No days approach** the threshold |

## Scripture attribution

Imported Part I passages currently store **reference + text only** — no translation designation on records. Attribution / copyright notice for public distribution needs owner review before sending.

## Required sender information

| Item | Status |
|---|---|
| Sender name / From | Prepared (`ONE_STORY_EMAIL_FROM`) |
| Reply-To | `support@onestoryjourney.com` (`ONE_STORY_EMAIL_REPLY_TO`) |
| Physical mailing address | **Not provided** — footer omits unless `ONE_STORY_MAILING_ADDRESS` is set. Do not invent. |

## Local preview

1. Start the local app (`npm run dev`)
2. Sign in as admin
3. Open **`/admin/one-story/preview/email`** (defaults to Day 001 when present)
4. Or from a devotion editor: **Email Preview**
5. Switch HTML / plain text, desktop / mobile, dark-mode simulation, fallback fonts, images disabled
6. Download HTML or plain-text samples locally
7. Preview transactional templates from the same page

Also linked from `/admin/one-story` and `/admin/one-story/preview`.

## Compatibility notes

**Assumptions (not live client lab results):** table layout + inline CSS targeting Gmail, Apple Mail, iPhone Mail, Outlook, and common Android clients; dark-mode simulation in admin preview only. Actual inbox testing remains an owner approval step before production sends.

## Not in 5C

Real sends, live Resend setting changes, production flag enablement, cron/webhook activation, migrations, publishing drafts, editorial content edits, stock artwork.
