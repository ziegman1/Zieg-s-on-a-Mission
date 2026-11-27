# ONE STORY Phase 5B — Automated Sequential Delivery Engine

Local implementation complete. **Do not apply migrations, commit, push, deploy, register webhooks, or enable production flags** without owner approval.

## Feature flags (remain off)

| Variable | Purpose |
|---|---|
| `ONE_STORY_DAILY_DELIVERY_ENABLED` | Delivery worker fail-closed gate (`0`) |
| `ONE_STORY_SUBSCRIPTIONS_ENABLED` | Enrollment (independent; remains `0`) |
| `ONE_STORY_DELIVERY_PERSISTENCE_MODE` | `mock` \| `database` |
| `ONE_STORY_EMAIL_DELIVERY_MODE` | Force mock sends (`mock` / `test`) |
| `ONE_STORY_RESEND_WEBHOOK_SECRET` | Svix webhook verification |
| `CRON_SECRET` | Scheduler auth (shared ZOAM cron pattern) |
| Reused | `ONE_STORY_RESEND_API_KEY`, `ONE_STORY_EMAIL_FROM`, `ONE_STORY_EMAIL_REPLY_TO`, `ONE_STORY_PUBLIC_ORIGIN` |

## Architecture

- Independent of website reading progress, journals, bookmarks, and reader accounts.
- Ledger: `OneStoryDevotionalDelivery` with unique `(subscriptionId, dayNumber)` + stable `idempotencyKey` (`os-devotion:{subscriptionId}:{dayNumber}`).
- Every new confirmed subscriber starts at Day 001; Day 001 eligible promptly after confirmation when published + delivery enabled.
- Subsequent days eligible at **5:00 AM America/New_York** (`Intl`; no hardcoded UTC offset).
- At most one devotion per subscriber per Eastern calendar day; Day 002 never same Eastern day as Day 001.
- Cursor advances **only** on provider **ACCEPTED** (Resend message id returned). Queued/attempted alone do not advance.
- Webhook `email.delivered` → `DELIVERED` (confirmation only; no cursor change).
- Never skip unpublished/missing/archived days; never expose drafts; never auto-restart completed sequences; never backlog catch-up sends.
- Waiting for content: preserve subscription + `nextDayNumber`; skip without failure spam; resume when next sequential day publishes.
- Pause/resume preserve cursor; resume at next eligible morning. Unsubscribe/suppression cancel queued work and block sends.
- Race boundary: messages already handed to Resend may still arrive after unsubscribe/pause.

## Delivery outcome definitions

| Term | Meaning |
|---|---|
| **Provider acceptance** | Resend API accepted the send and returned a message id for our idempotency key. Normal cursor advancement boundary. |
| **Confirmed delivery** | Webhook `email.delivered` correlated to our ledger row. Inbox receipt is **not** inferred from acceptance alone. |
| **Temporary failure** | Rate limit / 5xx / transient network — bounded retry with backoff + jitter. |
| **Permanent failure** | Invalid address / hard bounce / spam complaint — suppress; no indefinite retry; **do not** roll back cursor. |
| **Ambiguous** | Timeout / lost response after send may have started — mark `AMBIGUOUS`; no blind retry especially after Resend’s ~24h idempotency window. Manual reconciliation. |

Exactly-once **inbox** delivery is **not** claimed. Exactly-once **logical attempt** is protected by DB uniqueness + stable idempotency keys + leases.

## State machine

```
QUEUED → PROCESSING (atomic claim + lease)
PROCESSING → ACCEPTED | RETRYABLE_FAILURE | PERMANENT_FAILURE | AMBIGUOUS | CANCELLED
ACCEPTED → DELIVERED (webhook only)
RETRYABLE_FAILURE → PROCESSING (≤ max attempts)
* → CANCELLED (ineligible before handoff)
```

## Concurrency & idempotency

- Durable claims, bounded leases (~3 min), atomic state transitions.
- Overlapping cron / multi-instance safe; abandoned leases recoverable.
- Same idempotency key reused across retries of the same logical delivery.
- Resend idempotency window ~24h — do not blind-retry ACCEPTED/AMBIGUOUS after expiry.
- Batch size 25; keyed queries (no full subscriber load).

## Scheduling strategy

- Endpoint: `GET /api/cron/one-story-daily-delivery` (Bearer `CRON_SECRET`).
- Fail closed when `ONE_STORY_DAILY_DELIVERY_ENABLED` is off.
- **Not** registered in `vercel.json` this phase.
- Cron runs on the **primary deployment host** (not the ONE STORY publication host allowlist).
- Recommended future cadence: every **15 minutes** (prompt Day 001 + morning coverage).
- Requires **Vercel Pro** for sub-daily cron (Hobby is daily-only).
- Est. cost: Pro cron included on existing plan if already Pro; otherwise Pro upgrade required for 15m cadence. Resend volume billed separately. No new paid services introduced without approval.

### Missed runs

Recover next eligible devotion only — no backlog, no skip, respect one-per-Eastern-day. Delayed retries that land after 5 AM still count for that Eastern day; next morning is for the next narrative day only after acceptance + Eastern day boundary.

## Webhooks

- Endpoint prepared: `POST /api/one-story/webhooks/resend`
- Svix signature verification on raw body; reject invalid; replay protection via `OneStoryResendWebhookEvent.providerEventId`
- Events: delivered, delayed, bounced, complained, failed (as supported)
- Correlate by `providerMessageId`; ONE STORY credentials only; no ZOAM fallback
- Bounce/complaint → suppress subsequent sends; delays do not resend accepted mail
- **Do not** register/activate live webhook in Resend during 5B

## Email template

Functional HTML + plain-text renderer with full devotion fields, MY RESPONSE link, manage + unsubscribe links, List-Unsubscribe / List-Unsubscribe-Post (RFC 8058). No private journal content. Editorial polish deferred to Phase 5C.

## Admin & preview

| URL | Purpose |
|---|---|
| `/admin/one-story/delivery` | Operational dashboard (accepted vs delivered labels, backlog, failures, positions) |
| `/admin/one-story/preview/delivery` | Simulated scenarios; mock persistence; no production cursor mutation |

## Prepared migration (not applied)

`prisma/migrations/20261127070000_add_one_story_delivery_engine/migration.sql`

Models: `OneStoryDevotionalDelivery`, `OneStoryDeliverySchedulerRun`, `OneStoryResendWebhookEvent`.

## Operational monitoring (proposal — not activated)

Use existing admin dashboard + scheduler run history. Alert (later) on: stale leases, elevated permanent/ambiguous rates, waiting-for-content spikes, webhook verify failures, disabled-flag unexpected attempts. No paid monitoring activated in 5B.

## Not in 5B

Live cron activation, live Resend webhook registration, real emails, production flag enablement, migration apply, final editorial email design (5C), commit/push/deploy.
