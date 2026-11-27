# ONE STORY — Phase 7B Deployment Preparation

**Do not commit, push, migrate, or flip production flags without explicit owner authorization.**

## Vercel projects (read-only inventory)

| Project | Custom domains (prod aliases) | Purpose | Recommendation |
|---|---|---|---|
| **zieg-s-on-a-mission-lz9l** | `onestoryjourney.com`, `www.onestoryjourney.com`, `ziegsonamission.com`, `www.ziegsonamission.com` | **Active production** for ZOAM + ONE STORY shared app | **Keep connected** |
| zieg-s-on-a-mission | vercel.app only; sparse env; same git `main` | Duplicate / legacy deploy | **Eventually disconnect** after confirming no traffic |
| zieg-s-on-a-mission-gqrg | vercel.app only; sparse env; same git `main` | Duplicate / legacy deploy | **Eventually disconnect** after confirming no traffic |

All three currently auto-deploy from `ziegman1/Zieg-s-on-a-Mission` / `main`. Cron definitions for Mission Hub weekly digest exist on all three — **lz9l** is the traffic-bearing project.

Preserve shared infrastructure: one app, one Supabase DB, independent public identities via host routing.

## Domain cutover (preserve)

Production should retain:

- `ONE_STORY_PUBLIC_ORIGIN=https://onestoryjourney.com`
- `ONE_STORY_PUBLIC_HOSTS=onestoryjourney.com,www.onestoryjourney.com`
- `ONE_STORY_CANONICAL_METADATA=1`
- `ONE_STORY_CANONICAL_REDIRECTS=1`

Do not revert unless a documented regression appears.

## Migration execution plan (later phase — not initial disabled deploy)

Unapplied additive migrations (order matters):

1. `20261127010000_add_one_story_readers`
2. `20261127030000_add_one_story_journal_entries`
3. `20261127040000_add_one_story_reader_progress_bookmarks`
4. `20261127050000_add_one_story_account_management`
5. `20261127060000_add_one_story_subscriptions`
6. `20261127070000_add_one_story_delivery_engine`

### Pre-checks

- Confirm Supabase backup / PITR acceptable
- Confirm only these six are pending for ONE STORY (base `20261126120000_add_one_story` already applied)
- Confirm no unrelated failed migrations in `_prisma_migrations`
- Confirm `ONE_STORY_*_ENABLED` flags remain `0` during migrate

### Commands (owner-approved production only)

```bash
# Verify backup first (Supabase dashboard / project procedure)
CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND npm run db:migrate:deploy:production
```

Use project convention / `DIRECT_URL`. Do **not** `db push`. Do **not** migrate from a casual local shared-DB session.

### Post-checks

```sql
SELECT migration_name, finished_at FROM _prisma_migrations
WHERE migration_name LIKE '%one_story%' ORDER BY finished_at;

SELECT tablename FROM pg_tables
WHERE schemaname='public' AND tablename LIKE 'one_story%' ORDER BY 1;
```

Expect new tables: readers, sessions, challenges, rate buckets, journal_entries, progress, bookmarks, email_change_challenges, subscriptions (+ token tables), deliveries, scheduler_runs, webhook_events.

Spot-check ZOAM: admin login, storefront home, Mission Hub.

### Failure / recovery

- If migrate fails mid-way: do not continue; restore from backup / PITR; inspect `_prisma_migrations`
- No down migrations are provided — recovery is restore + re-attempt
- Application deploy without these migrations is safe while flags are off

### Distinction

| Step | Migrations | Flags |
|---|---|---|
| Initial disabled-feature app deploy | **Do not apply** | all `ENABLED=0` |
| Owner-testing / personal features | Apply 1–6 first | enable narrowly per 7B owner-testing doc |
| Public launch | Already applied | publish + public enrollment separately |

## Manual Vercel verification worksheet (lz9l)

Check in Vercel → Project → Settings → Environment Variables (Production).  
**Do not treat encrypted/masked secrets as missing** — confirm presence in UI.

| Variable | Recommended initial prod | Notes |
|---|---|---|
| `ONE_STORY_PUBLIC_ORIGIN` | `https://onestoryjourney.com` | Preserve cutover |
| `ONE_STORY_PUBLIC_HOSTS` | `onestoryjourney.com,www.onestoryjourney.com` | Preserve |
| `ONE_STORY_CANONICAL_METADATA` | `1` | Preserve |
| `ONE_STORY_CANONICAL_REDIRECTS` | `1` | Preserve |
| `ONE_STORY_READER_AUTH_ENABLED` | `0` / unset | Until owner testing |
| `NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED` | `0` / unset | |
| `ONE_STORY_READER_AUTH_SECRET` | present (secret) | Owner already configuring |
| `ONE_STORY_JOURNAL_ENABLED` | `0` / unset | |
| `ONE_STORY_JOURNAL_PERSISTENCE_MODE` | unset or `database` | **Never `mock` in prod** |
| `ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1` | present when journal on | Secret |
| `ONE_STORY_JOURNEY_ENABLED` | `0` | |
| `ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED` | `0` | |
| `ONE_STORY_SUBSCRIPTIONS_ENABLED` | `0` | |
| `ONE_STORY_DAILY_DELIVERY_ENABLED` | `0` | |
| `ONE_STORY_OWNER_TESTING_ENABLED` | `0` | |
| `ONE_STORY_EMAIL_FROM` / `AUTH_FROM` | present | Non-secret identities |
| `ONE_STORY_RESEND_API_KEY` | present when sending | Secret |
| `CRON_SECRET` | present for Mission Hub cron | Secret |
| `vercel.json` OS delivery cron | **absent** | Do not add yet |

## Test isolation note

`vitest.setup.ts` clears inherited `VERCEL` / `VERCEL_ENV` so developer shells linked to the Vercel CLI cannot accidentally flip production fail-closed paths during unit tests. Tests that assert production behavior stub those variables explicitly.

## Proposed commit structure (do not execute)

**Option A — single commit (recommended for this tree):**

```
feat(one-story): complete reader journey, email, and Engaging guide (flags off)

Add phases 4–5 reader auth/journal/journey/account/subscriptions/delivery,
Engaging with the Story, production mock fail-closed guards, and owner-testing
lab. Feature flags remain disabled; Part I stays DRAFT.
```

**Option B — split (if preferred for review):**

1. `feat(one-story): reader auth, journal, journey, and account (flags off)`
2. `feat(one-story): subscriptions, delivery engine, and email templates (flags off)`
3. `feat(one-story): Engaging with the Story reader guide`
4. `fix(one-story): reject production mock persistence; add owner-testing lab`
5. `docs(one-story): phase 7B env, migration, and owner-testing guides`
6. `test(analytics): isolate VERCEL env in geo/consent tests`

Include: all `src/lib/one-story/**` new/modified, publication + admin + API routes, Prisma schema + six migrations, `.env.example`, docs.  
Exclude: `.env.local`, `.vercel`, secrets, generated `.next`.
