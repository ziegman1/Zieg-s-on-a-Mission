# ONE STORY Scripture Standard — Berean Standard Bible (BSB)

**Adopted:** 2026-11-27 (owner-approved)  
**Replaces:** provisional ESV attribution for Part I

## Authoritative source

| Item | Value |
|---|---|
| Translation | Berean Standard Bible (BSB) |
| Publisher downloads | https://berean.bible/downloads.htm (Current, updated to 3rd Printing) |
| Official text file used | https://bereanbible.com/bsb.txt |
| Local snapshot | `.local/bsb/bsb.txt` (gitignored) |
| Download date | 2026-11-27 |
| Terms | https://berean.bible/terms.htm |

## Public-domain terms (verified 2026-11-27)

From https://berean.bible/terms.htm (dated April 30, 2023):

- Berean Bible texts are **officially dedicated to the public domain** as of April 30, 2023.
- **All uses are freely permitted.**
- Attribution is **appreciated but not required.**
- Applications that maintain the **verbatim official text** may bear the Berean name; derivatives that vary from the official text should not.

## Default editorial rule

1. **BSB is the default** for all ONE STORY Scripture quotations (website, email, PDF/print).
2. Other translations may be used only when a particular rendering is essential to the theological discussion, and only after applicable quotation permissions are verified.
3. Mark non-default translations explicitly on the passage (`translation` field) and in visible attribution.
4. Do not paraphrase Scripture. Use the official BSB wording from the publisher text file above.

## Attribution (shipped)

> Unless otherwise indicated, Scripture quotations are from the Berean Standard Bible (BSB), a translation dedicated to the public domain.

Link: https://berean.bible/

Code: `src/lib/one-story/scripture-attribution.ts` · UI: `OneStoryScriptureNotice`

## Part I conversion (2026-11-27)

- Backup: `.local/backups/where-are-you-pre-bsb-*.json` (gitignored)
- Dry-run: `.local/bsb/bsb-dry-run.json` / `bsb-dry-run-diff.md`
- Result: **126 / 126** passages set to BSB; devotion statuses unchanged (**42 DRAFT**)
- Reversible: restore scripture JSON from the pre-BSB backup file

## Future Parts

When importing new days, prefer BSB text at authoring time. Re-run comparison against `.local/bsb/bsb.txt` (or a freshly downloaded publisher file recorded with date) before publish.
