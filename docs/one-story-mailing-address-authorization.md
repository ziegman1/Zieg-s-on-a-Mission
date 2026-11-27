# ONE STORY — Physical mailing address authorization

## Rule

Do **not** publish a physical mailing address in ONE STORY email footers, privacy contact blocks, or public pages until the ministry owner authorizes a specific existing ministry address for this purpose.

- Do not invent an address.
- Do not use a personal residential address unless the owner explicitly authorizes that exact address for ONE STORY publication contact.
- Until authorized, footers omit the address (code already supports this via empty `ONE_STORY_MAILING_ADDRESS`).

## How to publish after authorization

1. Owner provides the **exact** address lines to use for ONE STORY.
2. Owner confirms in writing (email to support@onestoryjourney.com or release checklist) that the address is authorized for CAN-SPAM / publication contact.
3. Set production env on Vercel project `zieg-s-on-a-mission-lz9l`:

```bash
ONE_STORY_MAILING_ADDRESS="Exact authorized lines as provided"
```

4. Redeploy or restart so email renders pick up the value.
5. Preview a devotion/welcome email and confirm the footer shows only the authorized text.
6. Optionally mirror the same address in the Privacy Policy contact section once authorized (update the policy page deliberately; do not scrape env into public HTML without owner review).

## Current status

**Not authorized for publication in-repo.** Env remains unset until owner confirmation.
