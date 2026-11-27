import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addBookmark,
  isDevotionBookmarked,
  listBookmarksForReader,
  removeBookmark,
} from "./bookmarks";
import { resetOneStoryJourneyMockStoreForTests } from "./mock-store";

describe("ONE STORY bookmarks (mock)", () => {
  beforeEach(() => {
    resetOneStoryJourneyMockStoreForTests();
    process.env.ONE_STORY_JOURNEY_ENABLED = "1";
    process.env.ONE_STORY_JOURNEY_PERSISTENCE_MODE = "mock";
  });

  afterEach(() => {
    resetOneStoryJourneyMockStoreForTests();
    delete process.env.ONE_STORY_JOURNEY_ENABLED;
    delete process.env.ONE_STORY_JOURNEY_PERSISTENCE_MODE;
  });

  it("adds once per devotion and removes", async () => {
    await addBookmark({ readerId: "r1", devotionId: "d1", forceMock: true });
    await addBookmark({ readerId: "r1", devotionId: "d1", forceMock: true });
    const list = await listBookmarksForReader({ readerId: "r1", forceMock: true });
    expect(list).toHaveLength(1);
    expect(await isDevotionBookmarked({ readerId: "r1", devotionId: "d1", forceMock: true })).toBe(
      true,
    );
    await removeBookmark({ readerId: "r1", devotionId: "d1", forceMock: true });
    expect(await isDevotionBookmarked({ readerId: "r1", devotionId: "d1", forceMock: true })).toBe(
      false,
    );
  });

  it("does not share bookmarks across readers", async () => {
    await addBookmark({ readerId: "r1", devotionId: "d1", forceMock: true });
    expect(
      await isDevotionBookmarked({ readerId: "r2", devotionId: "d1", forceMock: true }),
    ).toBe(false);
  });
});
