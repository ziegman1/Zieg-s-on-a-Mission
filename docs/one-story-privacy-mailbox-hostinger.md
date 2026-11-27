# Hostinger — create and monitor support@onestoryjourney.com

Approved single monitored mailbox: **support@onestoryjourney.com**

Use this address for general inquiries, reader feedback, technical/account assistance, privacy inquiries, personal data requests, website Contact, Privacy Policy contact, and **Reply-To** on all automated ONE STORY emails.

Do **not** create or publish `privacy@onestoryjourney.com` or `hello@onestoryjourney.com` for ONE STORY. Resend sender identities remain separate:

- `ONE STORY <journey@onestoryjourney.com>`
- `ONE STORY Accounts <accounts@onestoryjourney.com>`

Owner action is required in Hostinger (or the DNS host for `onestoryjourney.com`) if the mailbox is not already live.

## Option A — Dedicated mailbox (preferred)

1. Sign in to [Hostinger](https://www.hostinger.com/) → **Emails** (or **Email Accounts**) for `onestoryjourney.com`.
2. Confirm MX records point to Hostinger email (or your chosen mail host).
3. Choose **Create email account** (skip if `support@` already exists).
4. Set local part to `support` so the full address is `support@onestoryjourney.com`.
5. Choose a strong unique password; store it in the ministry password manager (not in git, `.env`, or chat logs).
6. Open webmail once and send a test message to another monitored inbox, then reply, to confirm delivery both ways.
7. Enable notifications on the device(s) that will monitor this inbox.

## Option B — Forward to an existing monitored inbox

1. In Hostinger Email → **Forwarders**.
2. Create forwarder: `support@onestoryjourney.com` → the owner-authorized monitored destination.
3. Prefer keeping a copy in the support mailbox if “deliver and forward” is available.
4. Send a test to `support@onestoryjourney.com` and confirm arrival.
5. Ensure SPF/DKIM/DMARC still pass; prefer Option A for replies from `support@`.

## Production env

Set Reply-To explicitly (recommended) or rely on the code default of `support@onestoryjourney.com`:

```bash
ONE_STORY_EMAIL_REPLY_TO="support@onestoryjourney.com"
ONE_STORY_EMAIL_FROM="ONE STORY <journey@onestoryjourney.com>"
ONE_STORY_AUTH_FROM="ONE STORY Accounts <accounts@onestoryjourney.com>"
```

## Monitoring expectations

- Check at least every business day.
- Treat messages with subject **Privacy Request** as privacy / personal-data requests (see `docs/one-story-privacy-operations.md`).
- Do not auto-forward support mail into public channels that retain journal or personal data.

## Verification checklist (owner)

- [ ] `support@onestoryjourney.com` accepts mail
- [ ] Test message received
- [ ] Reply path works
- [ ] Access limited to authorized operators
- [ ] Monitoring cadence agreed
- [ ] Production `ONE_STORY_EMAIL_REPLY_TO` points at support@ (or default confirmed)
