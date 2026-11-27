# ONE STORY — Phase 7B Owner-Only Production Testing

**Status:** Implemented locally. Disabled by default. Do not enable until migrations and env are approved.

## Purpose

Allow the owner to exercise **real** reader persistence (auth, journal, journey, account, subscription confirmation) against production infrastructure **without**:

- Publishing Part I
- Opening public reader registration
- Enabling automated daily delivery
- Using admin simulated (mock) preview as a substitute for real DB behavior

Admin preview (`/admin/one-story/preview/*`) remains the **simulated** path. Owner testing (`/owner-testing`) is the **real persistence** path.

## Enable (after migrations + secrets)

On the production Vercel project (`zieg-s-on-a-mission-lz9l`), set:

| Variable | Value |
|---|---|
| `ONE_STORY_OWNER_TESTING_ENABLED` | `1` |
| `ONE_STORY_OWNER_TESTING_ALLOWLIST` | comma-separated owner emails |
| `ONE_STORY_OWNER_TESTING_AUTH_ALLOWLIST_ONLY` | `1` (default when testing enabled) |
| `ONE_STORY_OWNER_TESTING_FIXTURE_DAYS` | `1,2` (authorized draft fixtures only) |
| `ONE_STORY_OWNER_TESTING_FIXTURE_DAY` | legacy single-day override (optional) |
| `ONE_STORY_READER_AUTH_ENABLED` | `1` |
| `NEXT_PUBLIC_ONE_STORY_READER_AUTH_ENABLED` | `1` (optional nav) |
| `ONE_STORY_JOURNAL_ENABLED` | `1` when testing journal |
| `ONE_STORY_JOURNAL_PERSISTENCE_MODE` | `database` (**never** `mock` in production) |
| `ONE_STORY_JOURNEY_ENABLED` | `1` when testing progress/bookmarks |
| `ONE_STORY_JOURNEY_PERSISTENCE_MODE` | `database` |
| `ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED` | `1` when testing export/delete |
| `ONE_STORY_ACCOUNT_PERSISTENCE_MODE` | `database` |
| `ONE_STORY_SUBSCRIPTIONS_ENABLED` | `1` when testing confirm/manage |
| `ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE` | `database` |
| `ONE_STORY_DAILY_DELIVERY_ENABLED` | keep `0` |
| `ONE_STORY_EMAIL_DELIVERY_MODE` | keep unset/`mock` until a controlled live send is approved |

## How to test

1. Visit `https://onestoryjourney.com/owner-testing` (noindex).
2. Sign in with an allowlisted email (magic link). Non-allowlisted emails receive the generic response and **no** link.
3. Open authorized fixtures under `/owner-testing/day/001` and `/owner-testing/day/002` (DRAFT allowed only for listed fixture days).
4. Exercise MY RESPONSE, bookmarks, completion, and MY JOURNEY continue (001 → 002). Completing fixtures is not Part I completion.
5. Confirm public `https://onestoryjourney.com/day/001` and `/day/002` still 404 while DRAFT.

## Disable

Set `ONE_STORY_OWNER_TESTING_ENABLED=0` (or remove). Prefer also returning feature flags to `0` after the test window. Magic-link allowlist restriction lifts when owner testing is off (public enrollment remains separately gated by `ONE_STORY_READER_AUTH_ENABLED`).

## Safety properties

- No URL parameter grants access
- Allowlist + verified reader session required
- Mock persistence env rejected on production runtimes
- Public publication filters unchanged
- Admin preview forceMock remains separate and admin-gated
