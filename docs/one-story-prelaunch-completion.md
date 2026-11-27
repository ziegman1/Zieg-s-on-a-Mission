# ONE STORY — Prelaunch Completion Package

Local consolidated development. **Do not commit, push, deploy, change production env, apply migrations, send real emails, register cron, or publish without explicit authorization.**

---

## 1. Production account-management inspection (unchanged)

Ready deploy previously inspected: account APIs return **503 Not available** despite project env containing `ONE_STORY_ACCOUNT_*`. No unexpected public exposure. Production config left unchanged.

---

## 2. Completed local work (this cycle)

### Email
- Daily devotion: no personalized greetings; italic lyrics with stanza breaks; bold centered THE THOUGHT; improved secondary contrast; confirmed-subscriber footer copy simplified
- Subscription confirm: “Begin your journey.” / “Confirm My Subscription” + owner intro copy with optional first-name personalization
- Welcome: single brand mark; Earth-red BEFORE YOU BEGIN; gold Engaging CTA only; tagline in footer only; redundant tech copy removed; secondary nav stacks on mobile
- Shared: confirmed-subscriber footer wording; auth/unconfirmed transactional reasons preserved; responsive CSS at 320 / 390 / desktop; canonical `onestoryjourney.com` URLs in templates

### Scripture
- Full Part I audit: `docs/one-story-scripture-attribution-audit.md`  
- 73 exact ESV · 53 likely ESV excerpts · 0 discrepancies · 0 translations set  
- Crossway permission summary + draft copyright notice prepared  
- **No quotations modified; no translation assigned**

### Privacy & consent
- Privacy draft revised against implementation (cookies, analytics, providers, children, international, progress honesty)
- Contact email + mailing address deferred / not invented  
- Consent **daily-v1** preserved: “I would like to receive the daily ONE STORY devotional by email.”

### Media
- Admin readiness verified: `docs/one-story-media-readiness.md`  
- Dimensions / formats / upload locations documented  
- Default OG via env only — no invented URLs  
- **Storage:** private `one-story-assets` applied on shared Supabase (2026-11-27); ministry buckets unchanged — `docs/one-story-storage-authorization.md`

### Delivery / account (prior + this cycle)
- Welcome post-confirm (mock-safe) + prepared welcome ledger migration (not applied)
- Day 001 immediate when delivery enabled + published  
- Resume → next Eastern 5 AM; pause/unsub cancel open ledger rows  
- PDF Noto coverage accepted; CJK postlaunch  
- A11y fixes (ghost CTAs, focus, contrast, labels, alerts)

---

## 3. Remaining engineering (launch-blocking vs optional)

### Launch-blocking before consolidated release
| Item | Notes |
|---|---|
| Owner media assets | Cover, song, optional OG URL |
| Scripture designation + notices | Confirm ESV; set translation; ship copyright |
| Privacy final approval | Draft ready |
| Welcome migration apply | `20261127180000_add_one_story_welcome_delivery` |
| Single production deploy + AAT | See §7–§8 |

### Optional / postlaunch
CJK PDF fonts · day/book PDFs & music video · admin suppress UI · skip-link polish · inbox client lab

---

## 4. Outstanding owner decisions (one list)

1. Approve refined welcome / confirm / devotion email previews  
2. Approve privacy draft (contact email + mailing address still deferred)  
3. ~~Confirm Scripture translation~~ **BSB adopted 2026-11-27** (126/126 converted; public domain)  
4. ~~Fix Day 001 / Day 013 excerpt labeling~~ Done under BSB conversion  
5. ~~Authorize `one-story-assets` SQL~~ **Done 2026-11-27** — private bucket live; retry cover + M4A upload  
6. Finish uploading media + optional `ONE_STORY_DEFAULT_OG_IMAGE_URL`  
7. Disposable mailbox for email-change / deletion tests  
8. Authorize welcome migration + consolidated release  
9. Later: publish Day 001+, public enrollment, delivery cron, Resend webhook  

---

## 5. Consent (unchanged)

```
Version: daily-v1
Wording: "I would like to receive the daily ONE STORY devotional by email."
```

---

## 6. Environment configuration (consolidated release)

Preserve existing production owner-testing, reader auth, journal, journey settings.

Staged enablement after Ready deploy verification:

| Flag | When |
|---|---|
| `ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED=1` + `ACCOUNT_PERSISTENCE_MODE=database` | Restricted owner AAT |
| `ONE_STORY_SUBSCRIPTIONS_ENABLED=1` + `SUBSCRIPTION_PERSISTENCE_MODE=database` | After AAT / before public enrollment |
| `ONE_STORY_DAILY_DELIVERY_ENABLED=1` + `DELIVERY_PERSISTENCE_MODE=database` | Last — after cron + Resend approved |
| `ONE_STORY_EMAIL_DELIVERY_MODE` | Stay `mock` until live send approved |
| `ONE_STORY_DEFAULT_OG_IMAGE_URL` | When owner provides HTTPS URL |
| `ONE_STORY_MAILING_ADDRESS` | Optional; never invent |

Public enrollment remains off until launch checklist.

---

## 7. Migration sequence (do not apply until authorized)

1. Confirm prior reader/journal/journey/account/subscription/delivery migrations already applied in shared prod DB.  
2. Apply **`20261127180000_add_one_story_welcome_delivery`** before live welcome ledger use.  
3. Apply **`20261127190000_add_one_story_privacy_consents`** before enabling age/journal consent enforcement in production (additive; does not invent consent for existing rows).  
4. No other migrations in this package.

---

## 8. Final deployment procedure

1. Owner approves emails / privacy / scripture / media plan.  
2. Apply authorized migrations only.  
3. Single production deploy to **`zieg-s-on-a-mission-lz9l`**.  
4. Verify deploy **Ready** before flipping flags.  
5. Staged flags (§6). Keep delivery cron **unregistered** until authorized.  
6. Keep all 42 devotionals **DRAFT** until publish decision.  
7. Run restricted acceptance tests (§9).  
8. Separate later step: publish + public activation (§10).

**Prepared cron (not registered):** `src/app/api/cron/one-story-daily-delivery/route.ts`  
**vercel.json:** must **not** include ONE STORY cron until owner authorization. Target schedule: every morning window covering **5:00 AM America/New_York** (DST-aware via app timezone helpers).

---

## 9. Restricted production acceptance tests

Preserve owner account and journal. No email change / deletion until disposable mailbox approved.

1. Sign-in / MY ACCOUNT gate  
2. Account management after flag+deploy  
3. Sessions: revoke one, revoke others, sign out everywhere; DB rows match  
4. Journal / journey / fixtures 001–002 intact  
5. Exports PDF/MD/JSON/data package; `private, no-store`  
6. Fresh-auth on sensitive ops  
7. Mobile account layout  
8. Admin email previews (welcome, confirm, Day 001) — no real send  
9. Magic-link Authentication-Results / From headers (owner-initiated)  
10. Subscribe UI disabled until enrollment enabled  
11. 42 DRAFT; 0 unintended subscriptions/deliveries  
12. Host isolation + ZOAM unaffected  

---

## 10. Public activation sequence

1. Privacy + scripture notices live  
2. Media + OG set  
3. Restricted AAT passed  
4. Publish contiguous Day 001+  
5. Enable subscriptions → verify confirm + welcome (mock then live)  
6. Enable delivery → register cron → Resend tracking **off** → webhook  
7. Verify Day 001 immediate + next day 5 AM ET  
8. Open public enrollment  
9. Monitor suppression / failures  

---

## 11. Rollback

Redeploy previous Ready deployment; unset newly flipped flags; do **not** delete reader/journal data; leave drafts unpublished.

---

## 12. Related docs

- `docs/one-story-scripture-attribution-audit.md`  
- `docs/one-story-media-readiness.md`  
- Privacy draft: `/privacy` (publication)  
- Admin email preview: `/admin/one-story/preview/email`
