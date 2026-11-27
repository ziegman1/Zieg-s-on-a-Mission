# ONE STORY Part I — Scripture Attribution Audit

**Date:** 2026-11-27  
**Scope:** Part I (`WHERE ARE YOU?`), days 001–042 — 126 passages  
**Method:** Read-only Prisma extract; automated verse-by-verse compare against [bolls.life](https://bolls.life) ESV chapter JSON (`/tmp/one-story-esv-audit.json`); Crossway permissions pages. **No scripture text or translation fields were written.**

## Executive summary

| Metric | Result |
|---|---|
| Passages | **126** (3 per day × 42) |
| `translation` field set | **126 / 126 BSB** (converted 2026-11-27; see `docs/one-story-scripture-standard.md`) |
| Automated raw (bolls.life) | 69 exact · 52 excerpt · 5 “discrepancy” |
| After manual review of flags | **73** exact ESV · **53** likely ESV excerpt · **0** wording discrepancy · **0** uncertain |
| Unique verses (expanded) | **99** unique · **130** occurrences |
| Scripture share of Part I text | ~**11.1%** (under Crossway 25% work limit) |
| Max scripture % any day | ~**18.4%** (Day 025) |
| Half-book risk | **None** (Genesis heaviest ~30 unique verses) |
| 500-verse ceiling | **Well under** |

**Automated false positives (5):** Days 002 / 006 / 007 / 009 differ only in nested quotation marks (straight/curly or single/double nesting) vs bolls.life ESV — wording matches. Day 032 Acts 17:28 is a labeled excerpt whose leading `for` / quote markers broke substring matching.

**Verdict:** Quotations are strongly consistent with the **English Standard Version (ESV)**. They are **not** attributed in the database. Do **not** silently assign `ESV` until the owner confirms. If confirmed, Part I volume appears to fit Crossway **standard use** thresholds for website / email / PDF **with** required copyright notices and `(ESV)` marks.

## Crossway / ESV permissions (summary)

Source: [crossway.org/permissions](https://www.crossway.org/permissions/) and [digital](https://www.crossway.org/permissions/digital/) (fetched 2026-11-27).

Standard use (no formal license) generally allows up to **500 verses** when:

1. Quoted material ≤ **one-half of any one book**, and  
2. Quoted material &lt; **25%** of the total text of the work, and  
3. Not used as a commentary / biblical reference work requiring separate license, and  
4. Required copyright notice appears.

Treat website, email devotionals, and downloadable PDFs as published digital/print works → **full notice** + per-passage `(ESV)`.

### Draft notice (IF owner confirms ESV)

> Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. ESV Text Edition: 2025. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated in whole or in part into any other language. Used by permission. All rights reserved.

Do **not** ship ESV-quoted materials under a Creative Commons license.

## Passages requiring owner review

| Priority | Item | Action |
|---|---|---|
| P0 | All 126 `translation` unset | Owner designates translation (audit supports ESV); then set via content workflow |
| P0 | Public web / email / PDF | Confirm standard-use compliance; add notice + `(ESV)` |
| P1 | Day 001 — John 17:24 | **Fixed** — reference labeled `(excerpt)`; wording unchanged |
| P1 | Day 013 — 1 John 1:7 | **Fixed** — reference labeled `(excerpt)`; wording unchanged |
| P2 | Nested quotation typography | Optional house-style alignment |
| P2 | Commentary / commercial packaging | Confirm with counsel if needed |
| P2 | Future Parts cumulative volume | Re-run when Part II+ lands |

**No wording discrepancies** requiring silent correction were found. Quotations were **not** modified.

## Recommended owner next steps

1. Confirm Part I Scripture is ESV (or name another translation if any passages differ).  
2. Authorize setting `translation: "ESV"` on attributed passages.  
3. Ship copyright notice on web, email, and PDF; show `(ESV)` on quotes.  
4. Fix Day 001 / Day 013 excerpt labeling.  
5. File Crossway permission form if packaging could be construed as commercial commentary/reference or if future volume exceeds thresholds.
