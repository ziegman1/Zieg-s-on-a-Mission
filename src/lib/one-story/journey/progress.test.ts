import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getProgressForDevotion,
  listCompletedDevotionIds,
  setDevotionCompleted,
} from "./progress";
import { resetOneStoryJourneyMockStoreForTests } from "./mock-store";

describe("ONE STORY reader progress (mock)", () => {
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

  it("marks complete and reverses without requiring a journal", async () => {
    const done = await setDevotionCompleted({
      readerId: "r1",
      devotionId: "d1",
      completed: true,
      forceMock: true,
    });
    expect(done.completed).toBe(true);
    const ids = await listCompletedDevotionIds("r1", true);
    expect(ids.has("d1")).toBe(true);

    const undone = await setDevotionCompleted({
      readerId: "r1",
      devotionId: "d1",
      completed: false,
      forceMock: true,
    });
    expect(undone.completed).toBe(false);
    expect((await listCompletedDevotionIds("r1", true)).has("d1")).toBe(false);
  });

  it("isolates progress across readers", async () => {
    await setDevotionCompleted({
      readerId: "r1",
      devotionId: "d1",
      completed: true,
      forceMock: true,
    });
    expect(await getProgressForDevotion({ readerId: "r2", devotionId: "d1", forceMock: true })).toBeNull();
  });

  it("fails closed when journey is disabled", async () => {
    process.env.ONE_STORY_JOURNEY_ENABLED = "0";
    await expect(
      setDevotionCompleted({
        readerId: "r1",
        devotionId: "d1",
        completed: true,
      }),
    ).rejects.toThrow(/disabled/i);
  });
});
