# ONE STORY — Journal encryption & key management (Phase 4C)

## What this is (and is not)

Journal responses use **authenticated application-level encryption** (AES-256-GCM) before persistence.

This is **not end-to-end encryption**. Anyone who can access both:

1. the encrypted database rows, and  
2. the application encryption keys  

may technically decrypt journal content. Do not market absolute privacy claims beyond this architecture.

Operators must still treat journals as highly sensitive: no admin browser, no analytics, no email/AI/fundraising use.

---

## Algorithm

| Item | Value |
|---|---|
| Cipher | AES-256-GCM |
| Key length | 32 bytes |
| Nonce | 12 random bytes **per encryption** (never reused with the same key) |
| Auth tag | 16 bytes (GCM) |
| AAD | `one-story-journal\|v{version}\|{readerId}\|{devotionId}\|{entryId}` |

Tampering with ciphertext, nonce, tag, or bound identifiers fails closed (decrypt throws / entry omitted).

---

## Environment configuration

```bash
# Feature flags (keep off in production until approved)
ONE_STORY_JOURNAL_ENABLED=0
ONE_STORY_READER_AUTH_ENABLED=0

# Persistence: mock (local/admin preview) | database (after migration)
ONE_STORY_JOURNAL_PERSISTENCE_MODE=mock

# Active key version
ONE_STORY_JOURNAL_ACTIVE_KEY_VERSION=1

# Versioned key material (32 bytes, base64url)
ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1=<generate>
# Optional alias for v1 only:
# ONE_STORY_JOURNAL_ENCRYPTION_KEY=<same as V1>
```

### Generate a new key (does not read existing secrets)

```bash
node scripts/generate-one-story-journal-encryption-key.mjs
```

### Vercel

1. Project → Settings → Environment Variables → Production  
2. Add `ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1` (paste generated value)  
3. Add `ONE_STORY_JOURNAL_ACTIVE_KEY_VERSION=1`  
4. Keep `ONE_STORY_JOURNAL_ENABLED=0` until activation  
5. Never commit keys; never log key material

Keys must be **separate** from `AUTH_SECRET` and `ONE_STORY_READER_AUTH_SECRET`.

---

## Rotation strategy

1. Generate `ONE_STORY_JOURNAL_ENCRYPTION_KEY_V2`.  
2. Set `ONE_STORY_JOURNAL_ACTIVE_KEY_VERSION=2` so **new writes** use v2.  
3. Keep v1 available for **reads** of existing rows (`key_version` column).  
4. Optional background re-encrypt job (future): decrypt with v1, encrypt with v2, update row + `key_version`.  
5. After all rows are v2 and verified, retire v1 from the environment.  
6. Document recovery: restore key material from secrets manager / offline escrow before deleting old versions.

---

## Failure modes

| Condition | Behavior |
|---|---|
| Journal flag off | No public MY RESPONSE editor; APIs 503 |
| Database mode, missing key | Fail closed (503); no plaintext writes |
| Wrong key / tampered blob | Decrypt fails; entry not returned |
| Mock mode | In-memory only; labeled simulated; no shared DB writes |

---

## Encrypted search (future)

Do **not** create plaintext search indexes in Postgres.

Options for MY JOURNEY search later:

1. **Decrypt-in-process** for the authenticated reader’s entries only (small N).  
2. **Client-side search** after fetching decrypted entries to the reader’s device.  
3. Future **blind / searchable encryption** if scale requires — separate design approval.

Never ship cross-reader or admin full-text over journal plaintext.
