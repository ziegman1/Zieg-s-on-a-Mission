# ONE STORY — Phase 3G: Domain Configuration and Deployment Readiness

**Domain purchased:** `onestoryjourney.com`  
**Canonical origin:** `https://onestoryjourney.com`  
**www policy:** `https://www.onestoryjourney.com` → 308 → `https://onestoryjourney.com`  
**Status:** Readiness planning + code support prepared. **No commit, push, deploy, DNS change, Vercel domain attach, migration apply, or production env edit has been performed in this phase.**

Related: `docs/one-story-standalone-architecture.md`

---

## 1. Goals confirmed by current code

| Goal | Status |
|---|---|
| Independent publication layout (no ZOAM storefront chrome) | Ready — `(one-story-publication)` route group |
| ONE STORY host cannot expose admin/commerce/Mission Hub | Ready — allowlist + 404 in `src/proxy.ts` |
| ZOAM host continues normal `/`, `/shop`, `/admin`, `/community` | Unaffected when host ≠ trusted ONE STORY hosts |
| Draft confidentiality (unpublished parts/days 404 publicly) | Ready — public queries filter `PUBLISHED` only |
| ZOAM → ONE STORY canonical redirects | **Disabled** until `ONE_STORY_CANONICAL_REDIRECTS=1` |
| www → apex for ONE STORY | Ready in code (`buildOneStoryWwwToApexRedirectUrl`) once origin env is set |
| ZOAM apex → www | Unchanged (ziegsonamission.com only) |

---

## 2. Production environment variables (document only — do not set yet)

Apply in **Vercel → Project → Settings → Environment Variables → Production** only after the deployment that contains Phase 3F/3G code is live (or in the same release window as domain attach — see sequence).

### Phase A — after code deploy, when attaching the domain (redirects still off)

```bash
ONE_STORY_PUBLIC_ORIGIN="https://onestoryjourney.com"
ONE_STORY_PUBLIC_HOSTS="onestoryjourney.com,www.onestoryjourney.com"
ONE_STORY_CANONICAL_REDIRECTS="0"
```

Notes:

- Include **both** apex and `www` in `ONE_STORY_PUBLIC_HOSTS` so isolation/rewrites apply before/while www→apex runs.
- `ONE_STORY_PUBLIC_ORIGIN` must be the **non-www** URL.
- Keep `ONE_STORY_CANONICAL_REDIRECTS=0` until SSL + isolation checks pass.

### Phase B — only after verification (later approval)

```bash
ONE_STORY_CANONICAL_REDIRECTS="1"
```

Effect: `https://www.ziegsonamission.com/one-story/...` → 308 → `https://onestoryjourney.com/...`.

### Do not change for ONE STORY domain attach

- `NEXTAUTH_URL` / admin auth remain ZOAM-oriented.
- `NEXT_PUBLIC_SITE_URL` / `LEGAL_CONFIG.siteUrl` remain ZOAM.
- Resend from-addresses unchanged in 3G (email domain verification is a later phase).
- No reader-auth env vars yet.

---

## 3. Exact safe connection sequence

Do **not** skip ahead. Each step awaits explicit approval where marked.

### Step 0 — Preflight (local / owner review)

1. Audit uncommitted work (see §5); decide commit/PR scope.  
2. Confirm Part I + all 42 devotionals remain `DRAFT` in admin (do not publish).  
3. Confirm `ONE_STORY_CANONICAL_REDIRECTS` is unset/`0` everywhere.  
4. Run `npm test` (one-story), `tsc`, `npm run build` on the release candidate.

### Step 1 — Commit and deploy application code (approval required)

1. Commit Phase 2–3G ONE STORY + guards (recommended: focused PR; see §5).  
2. Push / merge to the branch that deploys the existing Vercel project.  
3. Verify production ZOAM still healthy: homepage, admin login, `/one-story` preview chrome.  
4. Verify public ONE STORY still shows **empty/unpublished** state (no accidental publish).

**Do not** attach the custom domain before this deploy if production does not yet include host-isolation code — attaching early would serve the full ZOAM app on `onestoryjourney.com`.

### Step 2 — Add domains in Vercel (approval required; no DNS cutover yet optional)

1. Vercel → Project → **Settings → Domains**.  
2. Add `onestoryjourney.com`.  
3. Add `www.onestoryjourney.com`.  
4. In Vercel domain UI, prefer **Redirect www → apex** *or* rely on app `308` www→apex (both apex and www should remain assigned to this project).  
5. Copy the exact DNS records Vercel shows (A/AAAA/CNAME). **Do not invent records.**

### Step 3 — DNS at the registrar (approval required)

1. Point apex + www per Vercel instructions.  
2. Wait for DNS + SSL “Valid” in Vercel.  
3. Do **not** set production ONE STORY env vars until the deploy in Step 1 is the live deployment (or set env then redeploy immediately — see Step 4).

### Step 4 — Set Production env vars + redeploy (approval required)

1. Set the Phase A trio (§2).  
2. Redeploy production so serverless/Edge picks up env.  
3. **Leave** `ONE_STORY_CANONICAL_REDIRECTS=0`.

### Step 5 — Verification checklist (must pass before Step 6)

| Check | Expected |
|---|---|
| `https://onestoryjourney.com/` | ONE STORY landing, publication chrome, no ZOAM header/footer |
| `https://onestoryjourney.com/admin` | **404** |
| `https://onestoryjourney.com/community` | **404** |
| `https://onestoryjourney.com/shop` | **404** |
| `https://onestoryjourney.com/api/admin/shipping` | **404** |
| `https://www.onestoryjourney.com/` | **308** → `https://onestoryjourney.com/` |
| `https://www.ziegsonamission.com/admin` | Admin still works |
| `https://www.ziegsonamission.com/one-story` | Still works (no force redirect yet) |
| Published public days on new domain | None (drafts stay private) |
| Canonical tags on ONE STORY pages | `https://onestoryjourney.com/...` |

### Step 6 — Enable ZOAM → ONE STORY redirects (separate approval)

1. Set `ONE_STORY_CANONICAL_REDIRECTS=1`.  
2. Redeploy.  
3. Confirm `https://www.ziegsonamission.com/one-story/day/001` → `https://onestoryjourney.com/day/001` (308) when that day is eventually published.

---

## 4. DNS / Vercel notes (owner actions)

- Registrar: wherever `onestoryjourney.com` was purchased.  
- Use **Vercel’s displayed records** for apex and www.  
- TTL: use provider default or 300s during cutover.  
- Email (MX): unchanged by web DNS unless you later add Resend for `@onestoryjourney.com` (not part of 3G).  
- Do not point the domain at a new Vercel project — **same** ZOAM project only.

---

## 5. Uncommitted changes — deployment readiness audit

Branch: `main` tracking `origin/main` (ahead only via local uncommitted/untracked work).

### ONE STORY / platform (required for domain attach)

- `src/app/(one-story-publication)/**`, `src/app/admin/one-story/**`, `src/app/api/one-story/**`, `src/app/api/admin/one-story/**`
- `src/components/one-story/**`, `src/lib/one-story/**`
- `src/proxy.ts` (host isolation, rewrites, www→apex, gated ZOAM redirects)
- `src/app/sitemap.ts`, `src/app/robots.ts`
- `prisma/schema.prisma` + `prisma/migrations/20261126120000_add_one_story/`
- Env/migrate guards: `scripts/env-identity*`, `assert-dev-environment`, `migrate-deploy`, `runtime-guards*`
- Docs: `docs/one-story-*.md`, `docs/environment-isolation.md`
- Storage SQL (review only): `supabase/storage/one-story-assets-policies.sql`

### Adjacent / possibly unrelated (review before one fat deploy)

- `src/data/storefront-navigation.ts` (+ test)
- `src/app/api/checkout/route.ts`, `sync-printify`, `webhooks/stripe` (runtime guards)
- `src/lib/mission-hub/resend-client.ts`
- `package.json`, `vitest.config.ts`, `.env.example`

**Recommendation:** Ship ONE STORY + env guards as the primary release candidate; confirm checkout/nav/stripe diffs are intentional and safe for production before bundling.

### Migration caution

- Migration `20261126120000_add_one_story` is additive.  
- Shared DB may already have tables from earlier approved/local work — **verify** with Prisma/Supabase before `migrate deploy`.  
- Phase 3G does **not** authorize running production migrations. If tables already exist, deploy app code only. If missing, require a separate explicit migrate approval.

### Content caution

- Publishing is orthogonal to domain attach.  
- Keep Part I + 42 devotionals **DRAFT**. Public routes only list `PUBLISHED`.

---

## 6. Rollback strategy

**Critical host-isolation rule:** If `onestoryjourney.com` / `www.onestoryjourney.com` are attached to this project, **detach or otherwise block those domains before** rolling back to any deployment that lacks ONE STORY host isolation. Never leave the independent domain pointing at an unrestricted ZOAM deployment (full admin, Mission Hub, commerce, and APIs would be reachable on the publication host).

| Failure | Immediate action |
|---|---|
| Wrong content on new domain / isolation fail | **First** remove/disable custom domains (or clear `ONE_STORY_PUBLIC_HOSTS` and redeploy current isolation build); then investigate |
| Need to revert app code while domain is live | **Detach** `onestoryjourney.com` + `www` (or point DNS away / Vercel block) **before** promoting a pre-isolation deployment |
| www loop / bad redirect | Clear `ONE_STORY_PUBLIC_ORIGIN` temporarily; fix DNS/Vercel redirect settings |
| ZOAM `/one-story` wrongly redirecting | Set `ONE_STORY_CANONICAL_REDIRECTS=0` (and keep `ONE_STORY_CANONICAL_METADATA=0` if needed) → redeploy |
| App regression on ZOAM only | Revert the ZOAM deploy **only after** independent domains are detached or still served by an isolation-capable deployment |
| DNS mistake | Restore prior DNS at registrar; Vercel domains can stay unassigned |

Rollback does **not** require deleting draft devotionals or rolling back additive schema if already applied.

---

## 7. Security reminders

- Never enable `ONE_STORY_CANONICAL_REDIRECTS` before Step 5 passes.  
- Never trust arbitrary Host headers for auth links (future Phase 4).  
- Admin sessions stay on ZOAM host only.  
- ONE STORY host allowlist excludes `/admin`, `/api/admin/*`, commerce, Mission Hub.  
- Draft media/PDFs remain staff-gated via existing authorized routes.

---

## 8. Decisions requiring approval before proceeding

1. **Commit/PR** of the uncommitted ONE STORY + related changes (and whether to include nav/checkout diffs).  
2. **Production migrate** only if `one_story_*` tables are missing (confirm first).  
3. **Vercel domain attach** for `onestoryjourney.com` + `www`.  
4. **DNS cutover** at the registrar.  
5. **Production env** Phase A values + redeploy.  
6. Later: **Phase B** `ONE_STORY_CANONICAL_REDIRECTS=1`.  
7. Later: Resend/DNS email for `@onestoryjourney.com` (not 3G).

---

## 9. Phase 3G non-goals (observed)

- No commit / push / deploy  
- No production Vercel env or domain changes  
- No DNS changes  
- No migrations applied  
- No content published  
- No reader auth  
- No Resend identity changes  
