import { describe, expect, it } from "vitest";
import {
  devotionToMarkdown,
  parseOneStoryMarkdown,
  parseScriptureBlock,
  partExportMarkdown,
} from "./import-parse";

const SAMPLE = `# Part 1: Beginnings

Intro text.

## Day 001: First Light

### Lyrics

Line one
Line two

### Thought

A thought.

### Scripture

**Genesis 1:1** (ESV)
In the beginning, God created the heavens and the earth.

**Genesis 1:3** (ESV)
And God said, Let there be light.

### Reflection

Reflect.

### Response

Respond.

### Prayer

Pray.

## Day 002: Incomplete

### Lyrics

Only lyrics.
`;

describe("parseOneStoryMarkdown", () => {
  it("parses part, days, sections, and multiple scripture passages", () => {
    const result = parseOneStoryMarkdown(SAMPLE);
    expect(result.partHint?.partNumber).toBe(1);
    expect(result.partHint?.title).toBe("Beginnings");
    expect(result.devotions).toHaveLength(2);
    expect(result.devotions[0].title).toBe("First Light");
    expect(result.devotions[0].lyrics).toContain("Line one");
    expect(result.devotions[0].scripture).toHaveLength(2);
    expect(result.devotions[0].scripture[0].reference).toBe("Genesis 1:1");
    expect(result.devotions[0].missingRequired).toEqual([]);
    expect(result.devotions[1].missingRequired.length).toBeGreaterThan(0);
  });

  it("flags unrecognized section headings", () => {
    const result = parseOneStoryMarkdown(`## Day 003: X

### Lyrics

L

### Mystery Section

Nope
`);
    expect(result.devotions[0].unrecognizedSections.some((u) => u.heading.includes("mystery"))).toBe(
      true,
    );
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});

describe("markdown export round-trip", () => {
  it("reimports an exported devotion without losing section content", () => {
    const parsed = parseOneStoryMarkdown(SAMPLE);
    const source = parsed.devotions[0];
    const exported = devotionToMarkdown(source);
    const again = parseOneStoryMarkdown(exported);
    expect(again.devotions).toHaveLength(1);
    const round = again.devotions[0];
    expect(round.dayNumber).toBe(source.dayNumber);
    expect(round.title).toBe(source.title);
    expect(round.lyrics).toBe(source.lyrics);
    expect(round.thought).toBe(source.thought);
    expect(round.reflection).toBe(source.reflection);
    expect(round.response).toBe(source.response);
    expect(round.prayer).toBe(source.prayer);
    expect(round.scripture).toEqual(source.scripture);
    expect(round.missingRequired).toEqual([]);
  });

  it("reimports an exported part with multiple days", () => {
    const parsed = parseOneStoryMarkdown(SAMPLE);
    const complete = parsed.devotions.filter((d) => d.missingRequired.length === 0);
    const markdown = partExportMarkdown(
      {
        partNumber: parsed.partHint!.partNumber,
        title: parsed.partHint!.title,
        introduction: parsed.partHint!.introduction,
      },
      complete,
    );
    const again = parseOneStoryMarkdown(markdown);
    expect(again.partHint?.partNumber).toBe(1);
    expect(again.partHint?.title).toBe("Beginnings");
    expect(again.devotions).toHaveLength(complete.length);
    expect(again.devotions[0].title).toBe(complete[0].title);
    expect(again.devotions[0].lyrics).toBe(complete[0].lyrics);
  });
});

describe("parseScriptureBlock", () => {
  it("parses bold references with translations", () => {
    const passages = parseScriptureBlock("**John 1:1** (NIV)\nIn the beginning was the Word.");
    expect(passages[0].reference).toBe("John 1:1");
    expect(passages[0].translation).toBe("NIV");
    expect(passages[0].text).toContain("Word");
  });
});
