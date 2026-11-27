# ONE STORY — Final Production Release

**Date:** 2026-11-27  
**Target:** https://onestoryjourney.com · Vercel `zieg-s-on-a-mission-lz9l`

---

## 1. Release verification (live)

| Item | Status |
|---|---|
| Part I `where-are-you` | **PUBLISHED** (owner-published) |
| 42 Part I devotionals | **All DRAFT** (0 published) — intentional until activation |
| Cover + hosted M4A | Present in private `one-story-assets` |
| Music video URL | **Not set** (`null`) — optional; player/embed hidden |
| Public part page | 200 with artwork/audio; no day index until days publish |
| Public `/day/1` | Not found while draft |
| Private bucket | `one-story-assets` private; media via app routes; Range **206** works |
| Scripture attribution | **BSB** (public domain) — **126/126** converted 2026-11-27; see `docs/one-story-scripture-standard.md` |
| Consent daily-v1 | Preserved |
| Email designs | Approved in this release (confirm / welcome / devotion) |
| Privacy | Policy effective **2026-11-27**; contact **support@onestoryjourney.com** (subject “Privacy Request”); age + journal consent enforced; **mailing address still owner-authorized only** |
| Prod env (present, values not exposed) | Reader auth, journal, journey, account mgmt, owner-testing, ONE_STORY Resend, secrets, Supabase, `CRON_SECRET` |
| Prod env (intentionally absent until activation) | Subscriptions / daily delivery flags, `ONE_STORY_EMAIL_DELIVERY_MODE` live, default OG URL, mailing address |
| `vercel.json` ONE STORY cron | **Not registered** (Mission Hub cron only) |
| ZOAM isolation | Unchanged ministry buckets/policies; ONE STORY host routes separate |

### Scripture / BSB
Part I uses the **Berean Standard Bible** (public domain as of 2026-04-30 per berean.bible/terms.htm). No Crossway volume ceiling applies to BSB. Attribution + berean.bible link shipped on web + devotion emails.  
**Outstanding:** Owner must create/monitor `support@onestoryjourney.com` (Hostinger steps in `docs/one-story-privacy-mailbox-hostinger.md`), set `ONE_STORY_EMAIL_REPLY_TO=support@onestoryjourney.com`, and authorize `ONE_STORY_MAILING_ADDRESS` before publishing a physical address (`docs/one-story-mailing-address-authorization.md`). Apply migration `20261127190000_add_one_story_privacy_consents` before production consent enforcement. Confirm Resend open/click tracking off on the ONE STORY domain only. Do not use privacy@ or hello@ for ONE STORY.

### Multimedia fixes in this release
- Preview banner no longer shows contradictory “Unpublished preview · PUBLISHED”
- M4A served as `audio/mp4`; player resolves duration / seeking (Range already supported)

---

## 2. Owner acceptance testing checklist

Use **approved disposable recipients only**. Do not use ministry lists. Do not delete the owner account.

1. Public part page: cover, intro, play/seek/mute audio (desktop + mobile)
2. Confirm no music video until URL saved; save a YouTube URL and verify embed
3. Passwordless sign-in (owner allowlist) + session revoke / sign out everywhere
4. Age eligibility checkbox (new account) + one-time gate for any pre-existing account without recorded eligibility
5. Journal consent before first save; withdraw + export/delete path in My Account
6. Journal save, reload, second device/browser
7. My Journey progress + bookmarks
8. Journal PDF/MD/JSON + personal data package exports (`private, no-store`)
9. Subscribe (when flag on for AAT): age + daily-v1 consent separate; confirm email → welcome → Day 001 immediate
10. Email HTML: canonical onestoryjourney.com links; manage/unsubscribe/privacy; List-Unsubscribe; mailing address only if env set; SPF/DKIM/DMARC pass
11. Pause / resume / unsubscribe (independent of account deletion)
12. Disposable account deletion
13. Confirm ZOAM shop/Mission Hub unaffected; no storefront analytics on ONE STORY host

---

## 3. Final public activation (after AAT approval)

Keep registration, subscriptions, and automated delivery **restricted** until this sequence.

1. Confirm Crossway notice live + any counsel permission decision  
2. Publish contiguous Day 001–042 (Part already published)  
3. Set `ONE_STORY_DEFAULT_OG_IMAGE_URL` if not relying solely on part cover  
4. Enable public reader registration (existing reader-auth flags already staged for owner testing — open allowlist / enrollment as designed)  
5. Confirm journal + journey + account management remain on  
6. Enable subscriptions (`ONE_STORY_SUBSCRIPTIONS_ENABLED` + persistence `database`) with email mode still mock → then live  
7. Enable daily delivery + register cron for Eastern 5 AM window (DST via `America/New_York`)  
8. Open public navigation/indexing as already configured for published content  
9. Monitor first welcome + Day 001 + next-day 5 AM ET  

### Rollback
Redeploy previous Ready deployment; unset newly flipped subscription/delivery flags; leave drafts unpublished if days were published in error; do not delete reader/journal data.

---

## 4. Genuine launch blockers vs postlaunch

**Blockers before unrestricted public email / enrollment**
- Owner AAT sign-off  
- `support@onestoryjourney.com` live + monitored; Reply-To set; mailing address owner-authorized before footer publication  
- Privacy consents migration applied in shared prod DB  
- 42 days still DRAFT (must publish in activation)  
- Subscriptions / delivery / ONE STORY cron not yet enabled (by design until AAT)  

**Not blockers / optional**
- Music video URL unset  
- CJK PDF fonts  
- Formal Crossway form if counsel decides packaging needs it beyond standard use  
