import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  mockJournalGet,
  mockJournalUpsert,
  resetOneStoryJournalMockStoreForTests,
} from "@/lib/one-story/journal/mock-store";
import {
  mockAddBookmark,
  mockClearJourneyReader,
  mockHasBookmark,
  mockSetCompleted,
  resetOneStoryJourneyMockStoreForTests,
} from "@/lib/one-story/journey/mock-store";
import { selectNextIncompleteDevotion } from "@/lib/one-story/journey/next-incomplete";
import {
  ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
  ONE_STORY_SCENARIO_PREVIEW_READER_ID,
} from "@/lib/one-story/preview/constants";
import { resetInteractivePreviewReader } from "@/lib/one-story/preview/reset-interactive";

describe("interactive admin preview persistence", () => {
  beforeEach(() => {
    resetOneStoryJournalMockStoreForTests();
    resetOneStoryJourneyMockStoreForTests();
  });

  it("uses one shared interactive reader id across journal and journey APIs", () => {
    const journalRoute = readFileSync(
      join(process.cwd(), "src/app/api/one-story/journal/preview/[devotionId]/route.ts"),
      "utf8",
    );
    const progressRoute = readFileSync(
      join(process.cwd(), "src/app/api/one-story/journey/preview/progress/route.ts"),
      "utf8",
    );
    const bookmarksRoute = readFileSync(
      join(process.cwd(), "src/app/api/one-story/journey/preview/bookmarks/route.ts"),
      "utf8",
    );
    const dayPage = readFileSync(
      join(process.cwd(), "src/app/admin/one-story/preview/day/[dayNumber]/page.tsx"),
      "utf8",
    );
    expect(journalRoute).toContain("ONE_STORY_INTERACTIVE_PREVIEW_READER_ID");
    expect(progressRoute).toContain("ONE_STORY_INTERACTIVE_PREVIEW_READER_ID");
    expect(bookmarksRoute).toContain("ONE_STORY_INTERACTIVE_PREVIEW_READER_ID");
    expect(dayPage).toContain("ONE_STORY_INTERACTIVE_PREVIEW_READER_ID");
    expect(dayPage).toContain("getJournalEntryForReader");
    expect(dayPage).not.toContain("initialEntry: null");
  });

  it("keeps scenario seeding off the interactive reader", () => {
    const journeyPage = readFileSync(
      join(process.cwd(), "src/app/admin/one-story/preview/journey/page.tsx"),
      "utf8",
    );
    expect(journeyPage).toContain("ONE_STORY_SCENARIO_PREVIEW_READER_ID");
    expect(journeyPage).toContain("listAdminPreviewCatalog");
    expect(journeyPage).toContain("OneStoryPreviewResetControl");
    expect(ONE_STORY_INTERACTIVE_PREVIEW_READER_ID).not.toBe(
      ONE_STORY_SCENARIO_PREVIEW_READER_ID,
    );
  });

  it("survives journal save then reload-shaped get for the interactive reader", () => {
    const readerId = ONE_STORY_INTERACTIVE_PREVIEW_READER_ID;
    const devotionId = "dev_day_001";
    const saved = mockJournalUpsert({
      readerId,
      devotionId,
      plaintext: "A quiet response after Day 001.",
      expectedRevision: 0,
    });
    expect(saved.ok).toBe(true);
    const loaded = mockJournalGet(readerId, devotionId);
    expect(loaded?.plaintext).toBe("A quiet response after Day 001.");
    expect(loaded?.revision).toBe(1);
  });

  it("does not false-conflict when expectedRevision tracks the prior save", () => {
    const readerId = ONE_STORY_INTERACTIVE_PREVIEW_READER_ID;
    const devotionId = "dev_day_001";
    const first = mockJournalUpsert({
      readerId,
      devotionId,
      plaintext: "first",
      expectedRevision: 0,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = mockJournalUpsert({
      readerId,
      devotionId,
      plaintext: "first then more",
      expectedRevision: first.row.revision,
    });
    expect(second.ok).toBe(true);
  });

  it("resets interactive activity without clearing the scenario reader", () => {
    mockJournalUpsert({
      readerId: ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
      devotionId: "d1",
      plaintext: "keep me until reset",
      expectedRevision: 0,
    });
    mockSetCompleted(ONE_STORY_INTERACTIVE_PREVIEW_READER_ID, "d1", true);
    mockAddBookmark(ONE_STORY_INTERACTIVE_PREVIEW_READER_ID, "d1");

    mockJournalUpsert({
      readerId: ONE_STORY_SCENARIO_PREVIEW_READER_ID,
      devotionId: "s1",
      plaintext: "scenario fixture",
      expectedRevision: 0,
    });
    mockSetCompleted(ONE_STORY_SCENARIO_PREVIEW_READER_ID, "s1", true);

    resetInteractivePreviewReader();

    expect(mockJournalGet(ONE_STORY_INTERACTIVE_PREVIEW_READER_ID, "d1")).toBeNull();
    expect(mockHasBookmark(ONE_STORY_INTERACTIVE_PREVIEW_READER_ID, "d1")).toBe(false);
    expect(mockJournalGet(ONE_STORY_SCENARIO_PREVIEW_READER_ID, "s1")?.plaintext).toBe(
      "scenario fixture",
    );

    mockClearJourneyReader(ONE_STORY_SCENARIO_PREVIEW_READER_ID);
  });

  it("recommends the earliest incomplete day across a 42-day-shaped catalog", () => {
    const catalog = Array.from({ length: 42 }, (_, i) => ({
      id: `d${i + 1}`,
      dayNumber: i + 1,
      title: `Day ${i + 1}`,
      partId: "p1",
      partNumber: 1,
      partTitle: "WHERE ARE YOU?",
      partSlug: "where-are-you",
    }));
    const completed = new Set(["d1"]);
    const next = selectNextIncompleteDevotion(catalog, completed);
    expect(next?.dayNumber).toBe(2);
    expect(next?.devotionId).toBe("d2");
  });
});
