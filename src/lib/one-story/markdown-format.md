# ONE STORY — Canonical Markdown import format

Use this shape when pasting or uploading Markdown for bulk import.
Unrecognized headings are reported and never silently discarded.

```markdown
# Part 1: The Beginning

Optional part introduction paragraph(s) before the first day.
(Part lines are optional if you select a part in the import UI.)

## Day 001: Title of the Devotion

### Lyrics

Poetic lines
with intentional
line breaks.

### Thought

Paragraph one.

Paragraph two.

### Scripture

**Genesis 1:1** (ESV)
In the beginning, God created the heavens and the earth.

**Genesis 1:2** (ESV)
The earth was without form and void...

### Reflection

...

### Response

...

### Prayer

...

## Day 002: Next Title

### Lyrics
...
```

## Recognized section headings

Case-insensitive; optional trailing colon. Aliases:

- Lyrics / Song / Song Lyrics
- Thought / Thoughts
- Scripture / Scriptures / Bible / Word
- Reflection / Reflections
- Response / Responses / Application
- Prayer / Prayers / Closing Prayer

## Day headings

- `## Day 1: Title`, `## Day 001 — Title`, `## Day 12 Title`
- `## Day 001` with title on the same line after `:` or `—` or `-`

## Part headings

- `# Part 1: Title`, `# Part 1 — Title`

## Rules

- Imports save as **drafts** by default.
- Duplicate day numbers / slugs conflict with existing rows → blocked unless you skip that day.
- Required for publish (not for draft save): Lyrics, Thought, Scripture, Reflection, Response, Prayer.
- Trailing content that is not under a known section is listed as unrecognized and blocks import until resolved or explicitly ignored in the UI.
