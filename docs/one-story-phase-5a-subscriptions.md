# ONE STORY Phase 5A — Daily Devotional Subscriptions & Consent

Local implementation complete. **Do not apply migrations, commit, push, deploy, or enable production flags** without owner approval.

## Feature flags (default off)

| Variable | Purpose |
|---|---|
| `ONE_STORY_SUBSCRIPTIONS_ENABLED` | Enrollment, confirm, manage, unsubscribe |
| `ONE_STORY_DAILY_DELIVERY_ENABLED` | Future scheduler only — remains off |
| `ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE` | `mock` \| `database` |
| `ONE_STORY_EMAIL_FROM` | `ONE STORY <journey@onestoryjourney.com>` |
| `ONE_STORY_EMAIL_REPLY_TO` | `support@onestoryjourney.com` (monitored; code default if unset) |
| Reused | `ONE_STORY_RESEND_API_KEY`, `ONE_STORY_PUBLIC_ORIGIN`, email mock mode |

Enrollment never implicitly activates daily delivery.

## Architecture

- Independent `OneStorySubscription` identity — not FK-linked to `OneStoryReader` or ZOAM `User`
- Same email may hold reader account + subscription without merging
- Double opt-in: request → check-email → branded confirm email → POST confirm (GET never activates)
- Delivery cursor starts at Day 001; independent of website progress/bookmarks
- `WAITING_FOR_CONTENT` is delivery readiness, not a consent status

## Consent statuses

`PENDING` → `ACTIVE` (confirm) → `PAUSED` / `UNSUBSCRIBED` / `SUPPRESSED`

Renewal from `UNSUBSCRIBED` requires new explicit consent + re-confirm (returns to `PENDING`). No silent reactivation.

## Prepared migration (not applied)

`prisma/migrations/20261127060000_add_one_story_subscriptions/migration.sql`

## Local previews

- `/admin/one-story/preview/subscribe`
- `/admin/one-story/preview/subscription-management`
- `/admin/one-story/subscriptions` (ops visibility; empty while flag off / no migration)

## Not in 5A

Daily delivery scheduler, real devotion emails, production flag enablement.
