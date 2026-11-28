import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  resolveDevotionUpdateInput,
  wasDevotionEverPublished,
} from "./resolve-published-update";
import { validateDevotionInput } from "./validation";

const publishedRow = {
  partId: "part-where-are-you",
  dayNumber: 1,
  slug: "day-001-before-the-beginning",
  status: "PUBLISHED" as const,
  publishedAt: "2026-11-27T00:00:00.000Z",
};

const baseContent = {
  title: "Before the Beginning",
  lyrics: "Updated lyrics",
  thought: "Updated thought that remains publishable.",
  scripture: [
    {
      reference: "Psalm 90:2",
      text: "From everlasting to everlasting You are God.",
      translation: "BSB",
      order: 1,
    },
  ],
  reflection: "Updated reflection body with enough substance for publish validation.",
  response: "Updated response.",
  prayer: "Updated prayer.",
};

describe("resolveDevotionUpdateInput for published edits", () => {
  it("treats PUBLISHED and publishedAt as ever-published", () => {
    expect(wasDevotionEverPublished(publishedRow)).toBe(true);
    expect(
      wasDevotionEverPublished({
        ...publishedRow,
        status: "DRAFT",
        publishedAt: "2026-11-27T00:00:00.000Z",
      }),
    ).toBe(true);
    expect(
      wasDevotionEverPublished({
        ...publishedRow,
        status: "DRAFT",
        publishedAt: null,
      }),
    ).toBe(false);
  });

  it("restores partId/dayNumber/slug when the client omits locked fields", () => {
    const resolved = resolveDevotionUpdateInput(publishedRow, {
      partId: "",
      dayNumber: Number.NaN,
      slug: "",
      ...baseContent,
    });
    expect(resolved.partId).toBe(publishedRow.partId);
    expect(resolved.dayNumber).toBe(1);
    expect(resolved.slug).toBe(publishedRow.slug);
    expect(resolved.title).toBe(baseContent.title);
    expect(resolved.lyrics).toBe(baseContent.lyrics);
  });

  it("passes publish validation after locked fields are restored", () => {
    const resolved = resolveDevotionUpdateInput(publishedRow, {
      partId: "",
      dayNumber: 0,
      ...baseContent,
    });
    expect(validateDevotionInput(resolved, "publish")).toEqual([]);
  });

  it("fails validation before restore when partId is empty", () => {
    const issues = validateDevotionInput(
      { partId: "", dayNumber: 1, ...baseContent },
      "publish",
    );
    expect(issues.some((i) => i.message === "Part is required.")).toBe(true);
  });

  it("does not override identity fields for never-published drafts", () => {
    const draft = {
      partId: "part-a",
      dayNumber: 7,
      slug: "day-007",
      status: "DRAFT" as const,
      publishedAt: null,
    };
    const resolved = resolveDevotionUpdateInput(draft, {
      partId: "part-b",
      dayNumber: 8,
      slug: "day-008",
      title: "Draft title",
    });
    expect(resolved.partId).toBe("part-b");
    expect(resolved.dayNumber).toBe(8);
    expect(resolved.slug).toBe("day-008");
  });
});

describe("published devotion editor wiring", () => {
  const formSrc = readFileSync(
    join(process.cwd(), "src/app/admin/one-story/devotions/devotion-editor-form.tsx"),
    "utf8",
  );
  const dbSrc = readFileSync(join(process.cwd(), "src/lib/one-story/db.ts"), "utf8");

  it("does not rely on disabled part select alone for FormData", () => {
    expect(formSrc).toMatch(/disabled=\{locked\}/);
    expect(formSrc).toMatch(/type="hidden"[\s\S]*name="partId"|name="partId"[\s\S]*type="hidden"/);
    expect(formSrc).toMatch(/devotion\?\.partId/);
    expect(formSrc).toContain("lockedPartId");
  });

  it("uses structured Scripture fields instead of a raw JSON textarea as the primary editor", () => {
    expect(formSrc).toMatch(/Scripture passages/);
    expect(formSrc).not.toMatch(/Scripture \(JSON array/);
    expect(formSrc).toMatch(/ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION|BSB/);
  });

  it("rehydrates locked identity in updateDevotion before validation", () => {
    expect(dbSrc).toContain("resolveDevotionUpdateInput");
  });
});
