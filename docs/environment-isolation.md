# Environment isolation (ZOAM)

## Owner decision (current)

Local development intentionally uses the **existing Ziegs on a Mission Supabase project** (same database as production). A separate Supabase project is **not** required.

This increases risk. Safeguards therefore distinguish:

| Activity | Allowed with shared opt-in? |
|---|---|
| `npm run dev` / Prisma Studio (runtime) | Yes, with explicit opt-in + terminal warning |
| Migrations, `db push`, seeds, destructive DB scripts | **No** — still blocked |
| Production migrate deploy | Only with dual confirmation flags |
| Outbound email / live Stripe / Printify mutations | **No** (unchanged runtime guards) |

## Shared production DB opt-in (`.env.local`)

```bash
ZOAM_ENV=development
PRODUCTION_SUPABASE_PROJECT_REF=ejzjzezrqhghoprdrtxt
ZOAM_ALLOW_SHARED_PRODUCTION_DB=1
ZOAM_SHARED_DB_ACK=I_UNDERSTAND_SHARED_PRODUCTION_DB
```

`npm run predev` / `assert:dev-environment` will print a clear warning that local development is connected to production data.

## Still blocked (even with opt-in)

```bash
npm run db:migrate
npm run db:migrate:deploy        # unless authorized production path
npm run db:migrate:deploy:direct
npm run db:push
npm run db:seed
npm run db:seed:admin
npm run test:order               # mutates data
npm run smoke:mission-hub-newsletter
```

Intentional production schema deploy only:

```bash
CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND npm run db:migrate:deploy:production
```

Requires both `ALLOW_PRODUCTION_MIGRATE=1` (set by the npm script) and `CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND`.

## Email / commerce protections

- Outbound email blocked unless `ZOAM_ENV=production` or `EMAIL_DELIVERY_MODE=live` + `EMAIL_ALLOW_REAL_RECIPIENTS=1`
- Live Stripe keys (`sk_live_`) blocked in development
- Printify sync blocked outside production unless `ALLOW_LIVE_EXTERNAL_SERVICES=1`

## ONE STORY storage

Private PDF bucket SQL (`supabase/storage/one-story-assets-policies.sql`) must still be applied on this Supabase project before PDF uploads work. Prefer a separately authorized storage change window; do not apply casually.

## Commands

| Command | Purpose |
|---|---|
| `npm run check:env-separation` | Reports isolated vs shared (+ opt-in) |
| `npm run assert:dev-environment` | Runtime gate (allows shared opt-in) |
| `npm run assert:dev-environment:mutating` | Blocks shared production DB |
| `CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND npm run db:migrate:deploy:production` | Intentional production migrate |

## ONE STORY content on the shared DB

- Import authentic devotionals as **drafts** only until explicitly approved for publish
- Do not fabricate content
- Do not modify unrelated production records
- Do not send emails or activate cron
