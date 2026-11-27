# ONE STORY — Operational privacy procedures (internal)

Effective with Privacy Policy dated **November 27, 2026**.  
Support / privacy contact: **support@onestoryjourney.com**  
Suggested privacy subject: **Privacy Request**

This document is for operators. Do not publish it as the public Privacy Policy.

---

## 1. Handling privacy inquiries

1. Monitor `support@onestoryjourney.com` (see Hostinger mailbox setup in `docs/one-story-privacy-mailbox-hostinger.md`).
2. Prioritize messages with subject **Privacy Request** (and clear personal-data language).
3. Acknowledge receipt within **3 business days**.
4. Classify the request: access, correction, deletion, export, unsubscribe, journal consent withdrawal, underage report, or general question.
5. Never paste journal plaintext into tickets, Slack, email threads, or screenshots shared outside need-to-know operators.
6. Reply from the support mailbox; keep a short internal log (date, request type, verification method, outcome) without storing journal content.

---

## 2. Verifying identity for personal data requests

Before disclosing or deleting account-linked data:

1. Prefer in-product actions by the signed-in reader (export, deletion, consent withdrawal).
2. For email requests, require the requester to use the **same email** as the reader account or subscription and complete a **one-time verification** (e.g. reply confirming a code sent to that address, or complete a fresh magic-link sign-in).
3. Do not accept third-party requests without legal process or documented authority.
4. If identity cannot be verified, explain what is needed and do not release personal data.

---

## 3. Access, correction, and deletion

| Request | Handling |
|---|---|
| Access / portability | Direct reader to account export tools when enabled; otherwise generate export via authorized admin tooling without emailing journal as attachments unless the reader explicitly requests and understands risk. Prefer secure download. |
| Correction | Display name and email-change flows in account settings. Subscription name via manage links. |
| Account deletion | Prefer in-product delete. Confirm independence from subscription. |
| Subscription stop | Prefer unsubscribe / manage links (no account required). Honor List-Unsubscribe one-click. |
| Journal deletion | Prefer per-entry delete or account delete; after consent withdrawal, deletion/export remain available. |

Document completion date. Note backup lag limitations honestly (live DB removal ≠ instant erasure of all backups).

---

## 4. Handling withdrawn journal consent

1. Withdrawal is recorded with timestamp; do **not** clear historical consent wording/version used for audit.
2. Stop accepting new journal writes server-side.
3. Remind the reader they may export or delete existing entries.
4. Do not resume processing journal content for any purpose other than fulfilling export/deletion, security, or legal obligations.
5. Re-consent requires an explicit new consent action (never silent reassignment).

---

## 5. Underage accounts / subscriptions (discovered under 18)

**Do not invent prior adult consent.**

When a credible report or evidence indicates a reader account or subscription belongs to someone under 18:

1. **Disable** personal features for that identity immediately (sessions revoked; block new magic links / journal writes / subscription sends as applicable).
2. **Do not** email journal content. Notify the support thread only with account identifiers (email, ids), not reflections.
3. **Delete** reader-owned personal data (profile, journal ciphertext rows, progress, bookmarks, sessions, outstanding challenges) from the live application database using established deletion tooling.
4. For subscriptions: unsubscribe / suppress the address and cease sends; retain only what is required for suppression/legal compliance.
5. If a parent/guardian contacts us, verify authority carefully; still delete underage personal data.
6. Record: discovery date, action taken, operator, and that no backdated eligibility was written.
7. Public devotionals remain readable; no age gate for ordinary public reading.

---

## 6. Analytics / tracking incidents

If advertising scripts, open/click tracking, or nonessential analytics appear on the ONE STORY host or ONE STORY Resend domain:

1. Disable immediately (layout/script removal; Resend domain tracking off).
2. Note what data may have been collected and for how long.
3. Update the public Privacy Policy if practices changed.
4. Assess whether affected users need notice under applicable law.

---

## 7. Mailing address publication

Publish a physical mailing address in email footers / contact blocks **only** after the owner authorizes a specific ministry address for ONE STORY and it is set in `ONE_STORY_MAILING_ADDRESS`. Never invent or use an unauthorized personal residential address.

---

## 8. Escalation

Unresolved legal demand, law-enforcement request, or security incident involving personal data: escalate to the ministry owner and qualified counsel before producing data beyond what the product already exposes to the account holder.
