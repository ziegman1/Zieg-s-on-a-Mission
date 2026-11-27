# ONE STORY — Standalone Publication Architecture (Phase 3F)

**Status:** Implemented in application code. Domain **purchased:** `onestoryjourney.com` (canonical `https://onestoryjourney.com`; www → apex). DNS/Vercel custom domain **not** attached yet; ZOAM→ONE STORY redirects **off** by default.  
**Shared stack:** Same Next.js app, Git repo, Vercel project, Supabase DB/storage, Resend account, and ZOAM admin dashboard.  
**Domain attach sequence:** `docs/one-story-phase-3g-domain-readiness.md`

---

## 1. Architecture overview

ONE STORY is an **independent public-facing publication** powered by Zieg’s on a Mission, running inside the existing ZOAM application:

| Concern | Approach |
|---|---|
| App / repo / Vercel | Shared |
| Database / storage | Shared Supabase (existing ONE STORY models + `one-story-assets`) |
| Admin CMS | `/admin/one-story/*` on ZOAM (unchanged auth) |
| Public ZOAM URLs | `/one-story/*` preserved for development |
| Independent domain | Host-based routing via `src/proxy.ts` + env config |
| Storefront chrome | **Removed** from ONE STORY — dedicated publication layout |

```text
                    ┌─────────────────────────────────────┐
                    │         Shared Next.js app          │
                    ├─────────────────┬───────────────────┤
                    │  ZOAM host      │  ONE STORY host   │
                    │  ziegsona…      │  (future domain)  │
                    │                 │                   │
                    │  /one-story/*   │  / → rewrite      │
                    │  /admin/*       │  /day/001         │
                    │  /shop, /…      │  /parts/[slug]    │
                    │                 │  block /admin etc │
                    └─────────────────┴───────────────────┘
```

---

## 2. Domain configuration

Final domain name is **not** selected. Configure only after purchase + DNS + Vercel verification.

### Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `ONE_STORY_PUBLIC_ORIGIN` | Canonical HTTPS origin: `https://onestoryjourney.com` | unset until attach |
| `ONE_STORY_PUBLIC_HOSTS` | `onestoryjourney.com,www.onestoryjourney.com` (+ local aliases) | unset until attach |
| `ONE_STORY_CANONICAL_REDIRECTS` | Set to `1` to 308 ZOAM `/one-story/*` → independent origin | off |
| `NEXT_PUBLIC_SITE_URL` / `NEXTAUTH_URL` | ZOAM origin helpers | existing |

**Security:** Canonical URLs, future auth links, and redirects use **only** configured origin/hosts — never arbitrary `Host` headers.

---

## 3. Routing strategy

### ZOAM host (current)

| URL | Behavior |
|---|---|
| `/one-story` | Landing (standalone publication chrome) |
| `/one-story/parts/[slug]` | Part |
| `/one-story/day/001` | Day |
| `/one-story/about` | About |
| `/one-story/privacy` | Privacy placeholder |
| `/one-story/subscribe` | Future subscription stub |
| `/one-story/sign-in` | Future auth stub |
| `/one-story/journey` | Future journey stub |

### Independent host (when `ONE_STORY_PUBLIC_HOSTS` matches)

| Public URL | Internal rewrite |
|---|---|
| `/` | `/one-story` |
| `/parts/[slug]` | `/one-story/parts/[slug]` |
| `/day/001` | `/one-story/day/001` |
| `/about`, `/privacy`, `/subscribe`, `/sign-in`, `/journey` | matching `/one-story/…` |

**Blocked on ONE STORY host (404):** `/admin`, `/api/admin/*`, `/community`, `/shop`, `/cart`, `/merch`, commerce APIs, Mission Hub, donor/recruit tools, and any path not on the allowlist. Allowed: publication paths, `/api/one-story/*`, `/_next/*`, selected static assets.

### Canonical redirects

Enabled **only** when:

1. `ONE_STORY_PUBLIC_ORIGIN` is a valid origin, and  
2. `ONE_STORY_CANONICAL_REDIRECTS=1`

Then ZOAM `/one-story/day/001` → `{ORIGIN}/day/001` (308). **Do not enable** before DNS/Vercel are verified.

Implementation: `src/lib/one-story/site.ts`, `src/proxy.ts`.

---

## 4. Trusted-host security

- `isTrustedOneStoryHost()` consults `ONE_STORY_PUBLIC_HOSTS` and the hostname of `ONE_STORY_PUBLIC_ORIGIN`.
- Standalone surface header: `x-one-story-surface: standalone|zoam` set by proxy (not client-controlled for security decisions beyond path prefix UX).
- Future magic-link generation must use `ONE_STORY_PUBLIC_ORIGIN`, not `request.headers.host`.
- Open-redirect protection: continue `safeCallbackUrl` patterns; restrict reader callbacks to ONE STORY paths/origin.

---

## 5. Publication layout

Route group: `src/app/(one-story-publication)/`

- Own layout/shell: wordmark nav, mobile menu, footer, loading, not-found
- **No** ZOAM `StorefrontHeader` / storefront footer / fundraising CTAs
- Design tokens unchanged (Eternity, Parchment, Ancient Gold, Earth, Graphite, Ash)

### Navigation (public)

Exposed when functional: **ONE STORY Home**, **Explore the Story**, **About**.  

Deferred (public hidden; visible as “Coming later / Preview” in admin preview): My Journey, Daily Devotions, Sign In.

### Footer

Links: About, Privacy; Contact labeled pending approval; credit: “A publication of Zieg’s on a Mission.” → ZOAM origin. Copyright line. Future subscription management link only in preview mode.

**Owner approval needed:** publication-specific privacy text, contact email/address, extended about copy. Current privacy page links to existing ZOAM `/privacy` without inventing new legal policy.

---

## 6. Vercel custom domain setup (manual — not performed in 3F)

1. Purchase domain externally.  
2. Vercel Project → Settings → Domains → add apex + `www` (or chosen host).  
3. Configure DNS (see below).  
4. Wait for SSL.  
5. Set env: `ONE_STORY_PUBLIC_ORIGIN`, `ONE_STORY_PUBLIC_HOSTS`.  
6. Deploy.  
7. Verify host isolation (admin 404 on ONE STORY host).  
8. Only then set `ONE_STORY_CANONICAL_REDIRECTS=1`.

---

## 7. DNS requirements (when ready)

Typical Vercel pattern:

| Type | Name | Value |
|---|---|---|
| A | `@` | Vercel A record IP (per Vercel UI) |
| CNAME | `www` | `cname.vercel-dns.com` (or project-specific) |

Follow the exact records shown in the Vercel domain panel. Do not change production DNS until intentionally launching.

---

## 8. Authentication implications (Phase 4A + domain)

See also `docs/one-story-reader-auth-architecture.md`.

| Topic | Requirement on independent domain |
|---|---|
| Auth.js trusted origins/hosts | Add ONE STORY origin to Auth.js `trustHost` strategy carefully; prefer explicit allowlist for link generation |
| Session cookies | **Separate reader cookie name/domain** for ONE STORY host; **do not** share admin session cookies across ZOAM ↔ ONE STORY domains |
| Admin auth | Remains on ZOAM host only; unchanged Credentials flow |
| Reader magic links | Absolute URLs from `ONE_STORY_PUBLIC_ORIGIN` only |
| Callback / redirect validation | Allow only ONE STORY paths; reject `/admin` callbacks |
| CSRF | Standard Auth.js + same-site cookies on ONE STORY host |
| Role isolation | `READER` cannot reach ZOAM admin; magic link must never elevate to ADMIN/STAFF |
| Email collisions | Per 4A policy; privileged ZOAM accounts must not gain alternate admin entry via reader links |
| Admin previews | Stay on `ziegsonamission.com/admin/one-story/preview/*` with staff session |
| Email sender | `journey@`, `accounts@` From identities; Reply-To / public contact `support@` via **existing Resend** account |

**Not implemented in 3F** (by design).

---

## 9. Email domain verification (future)

Continue using the existing Resend account. After domain purchase:

1. Add domain in Resend.  
2. Publish DNS: SPF, DKIM (Resend records), DMARC (`p=none` → quarantine as maturity allows).  
3. Configure From identities `journey@` / `accounts@` and monitored Reply-To `support@`.  
4. Keep Mission Hub / order senders on `ziegsonamission.com` unless intentionally consolidated.

Do not send mail or change identities in Phase 3F.

---

## 10. SEO and canonical strategy

| Item | Behavior |
|---|---|
| Canonical home/day/part | Prefer `ONE_STORY_PUBLIC_ORIGIN` short paths when set; else ZOAM `/one-story/…` |
| Open Graph / Twitter | ONE STORY siteName + per-page titles |
| Sitemap | ZOAM static routes + ONE STORY entries using **canonical** URLs (not duplicated) |
| Robots | Disallow `/admin/`, `/api/`; when independent origin set, also disallow ZOAM `/one-story/` to reduce duplicates |
| Drafts | Unpublished content 404s publicly; admin preview `noindex` |

---

## 11. Local testing instructions

Shared production DB safeguards unchanged (`ZOAM_ALLOW_SHARED_PRODUCTION_DB`, migrate gates). No separate DB assumed.

### A. Standalone chrome without custom domain

1. `npm run dev`  
2. Open:
   - http://localhost:3000/one-story  
   - http://localhost:3000/one-story/about  
   - http://localhost:3000/admin/one-story/preview (staff login)  
3. Confirm **no** ZOAM storefront header/footer/fundraising nav.

### B. Host-based routing locally

1. Add to `/etc/hosts`: `127.0.0.1 one-story.localhost`  
2. In `.env.local`:

```bash
ONE_STORY_PUBLIC_HOSTS="one-story.localhost"
# optional for absolute link checks:
# ONE_STORY_PUBLIC_ORIGIN="http://one-story.localhost:3000"
# ONE_STORY_CANONICAL_REDIRECTS must stay unset/0 locally unless intentionally testing redirects
```

3. Visit http://one-story.localhost:3000/  
4. Confirm rewrite to landing; `/day/001` works when published; `/admin` returns **404**; ZOAM http://localhost:3000/admin still works.

### C. Curl isolation check

```bash
curl -s -o /dev/null -w "%{http_code}" -H "Host: one-story.localhost" http://127.0.0.1:3000/admin
# expect 404 when ONE_STORY_PUBLIC_HOSTS includes one-story.localhost
```

---

## 12. Launch checklist

- [ ] Domain purchased  
- [ ] Vercel domain + SSL verified  
- [ ] DNS stable  
- [ ] Env: `ONE_STORY_PUBLIC_ORIGIN`, `ONE_STORY_PUBLIC_HOSTS`  
- [ ] Deploy  
- [ ] Host isolation tested (admin/commerce 404)  
- [ ] Canonical tags point to independent origin  
- [ ] Sitemap/robots reviewed  
- [ ] Owner-approved About/Privacy/Contact copy  
- [ ] Enable `ONE_STORY_CANONICAL_REDIRECTS=1`  
- [ ] Spot-check OG previews  
- [ ] Resend domain verification (before auth/email phases)

---

## 13. Rollback strategy

1. Set `ONE_STORY_CANONICAL_REDIRECTS=0` (immediate).  
2. If the independent domain is attached, **detach or block it before** rolling back to a build without host isolation — never leave it on an unrestricted ZOAM deployment.  
3. Remove or empty `ONE_STORY_PUBLIC_HOSTS` / `ONE_STORY_PUBLIC_ORIGIN` if host routing misbehaves (after domain safety above).  
4. ZOAM `/one-story/*` remains functional with publication chrome.  
5. Remove Vercel custom domain only if abandoning the hostname.  
6. No database migration required for 3F rollback.

---

## 14. Preview URLs (no domain purchase required)

| Preview | URL |
|---|---|
| Public publication (ZOAM path) | `/one-story` |
| About | `/one-story/about` |
| Privacy | `/one-story/privacy` |
| Admin standalone chrome preview | `/admin/one-story/preview` |
| Part / day / journey admin previews | `/admin/one-story/preview/parts/[slug]`, `/day/[n]`, `/journey` |

---

## 15. Outstanding decisions for owner

1. ~~Final domain name~~ → **onestoryjourney.com**  
2. ~~Apex vs `www` preference~~ → **apex canonical; www redirects to apex**  
3. When to enable ZOAM → ONE STORY canonical redirects (after domain verification)  
4. Contact email for footer  
5. Publication-specific privacy/about copy approval  
6. Favicon/OG artwork unique to ONE STORY (currently shared site icons)  
7. Phase 4B auth cookie naming on `onestoryjourney.com`  
8. Approve Phase 3G attach sequence (`docs/one-story-phase-3g-domain-readiness.md`)
