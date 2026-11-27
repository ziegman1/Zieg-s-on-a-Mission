# ONE STORY — Analytics and tracking audit

Audit date: 2026-11-27  
Scope: ONE STORY publication host / routes and ONE STORY email sends.

## Summary

ONE STORY retains **essential operational monitoring** and does **not** run storefront analytics, advertising pixels, or behavioral profiling on the publication surface. A cookie consent banner is **not** required for the technologies currently retained on ONE STORY (essential session cookie + optional local reading-size preference + ordinary server/host logs). If nonessential analytics are added later, reassess consent by jurisdiction before enabling them.

## Inventory

| Technology | Status on ONE STORY | Notes |
|---|---|---|
| Vercel Analytics / Speed Insights | Not loaded on ONE STORY publication layout | Not imported in `(one-story-publication)` shell |
| Storefront first-party analytics (`AnalyticsPrivacyProvider`, page-view ingest) | Not loaded on ONE STORY publication layout | Lives under storefront layout only |
| Google Analytics / GTM | Not present | No gtag/GTM scripts in ONE STORY surfaces |
| Meta Pixel / ad scripts | Not present | Ministry storefront must not inject into ONE STORY host |
| Shared ZOAM layout tracking | Isolated | Publication uses `OneStoryPublicationShell`, not storefront layout |
| Resend open tracking | Must stay **disabled** on ONE STORY sending domain | Domain-level setting; default off |
| Resend click tracking | Must stay **disabled** on ONE STORY sending domain | Domain-level setting; default off |
| Essential session cookie | Retained | Host-only reader session |
| Local storage reading-size preference | Retained | Device-local preference only |
| YouTube embeds | Click-to-load + `youtube-nocookie.com` | No iframe until reader opts in |
| Server / hosting logs | Retained (operational) | No journal plaintext, tokens, or emails in analytics events |
| Error monitoring | Operational only | Do not log journal bodies or auth tokens |

## Email open / click tracking

Resend configures open/click tracking **per sending domain**, not per message.

**Requirement:** On the dedicated ONE STORY Resend domain/subdomain used by `ONE_STORY_RESEND_API_KEY` / `ONE_STORY_EMAIL_FROM`, keep:

- `open_tracking: false`
- `click_tracking: false`

Do **not** change unrelated ministry Resend domains when adjusting ONE STORY.

Owner/operator checklist (Hostinger DNS / Resend dashboard or API):

1. Open Resend → Domains → ONE STORY sending domain → Configuration.
2. Confirm Open tracking and Click tracking are off.
3. Optionally verify via API (replace domain id and key):

```bash
curl -sS -X PATCH "https://api.resend.com/domains/DOMAIN_ID" \
  -H "Authorization: Bearer $ONE_STORY_RESEND_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"open_tracking":false,"click_tracking":false}'
```

Webhook handlers may still receive delivery/bounce/complaint events for reliability; opened/clicked events must not advance delivery cursors or drive personalization.

## Cookie consent banner decision

**Decision: do not add a ONE STORY cookie consent banner** under the current stack.

Rationale:

- No advertising or third-party behavioral scripts on the publication host.
- No nonessential first-party analytics collection on ONE STORY pages.
- Remaining storage is essential session + optional local preference.
- EU/UK-style consent banners are for nonessential tracking; reassess if that changes.

## Sensitive data exclusions

Do not emit in analytics, logs used for product metrics, email content, or admin dashboards:

- Journal plaintext
- Account email addresses (analytics events)
- Authentication tokens / magic-link URLs
- Sensitive reading activity beyond what the reader explicitly manages in-product (progress/bookmarks remain account data, not marketing analytics)

## Host isolation reminder

Ministry advertising or behavioral tracking scripts that may exist on the ZOAM storefront must not load on the ONE STORY publication host or `(one-story-publication)` layout.
