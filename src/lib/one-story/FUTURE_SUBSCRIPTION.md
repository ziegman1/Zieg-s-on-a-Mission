# ONE STORY — Future subscription architecture (Phase 3+)

Phase 2 intentionally does **not** implement subscribers, cron, or email delivery.
Preserve these requirements when building Phase 3:

- Anonymous double-opt-in; optional first name.
- Separate consent and unsubscribe from Mission Hub / Mail Suite.
- Day 001 on confirmation; then one devotion per local calendar day (America/New_York, 5:00 AM).
- Never send two scheduled devotion emails on the same local calendar day.
- Distinct intentional pause vs waiting for unpublished content; never auto-resume intentional pause.
- Resume caught-up subscribers when their next day is published.
- Atomic delivery claims, DB uniqueness + provider idempotency, uncertain-outcome reconciliation.
- Retry backoff, dead-letter, reliable batch continuation.
- Resend bounce/complaint handling; standards-compliant unsubscribe.
- No automatic enrollment of existing ministry contacts.
- Independent feature flags (`ONE_STORY_EMAIL_ENABLED`, cron flag, test allowlist).

Sender display name (approved): `ONE STORY | Ziegs On A Mission`.
