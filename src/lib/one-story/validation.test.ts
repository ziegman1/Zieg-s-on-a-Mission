import { describe, expect, it } from "vitest";
import { validateDevotionInput, validatePartInput } from "./validation";

describe("one-story validation", () => {
  it("requires core fields to publish a devotion", () => {
    const issues = validateDevotionInput(
      {
        partId: "p1",
        dayNumber: 1,
        title: "T",
        lyrics: "",
        thought: "",
        scripture: [],
        reflection: "",
        response: "",
        prayer: "",
      },
      "publish",
    );
    expect(issues.map((i) => i.field)).toEqual(
      expect.arrayContaining(["lyrics", "thought", "scripture", "reflection", "response", "prayer"]),
    );
  });

  it("allows incomplete drafts", () => {
    const issues = validateDevotionInput(
      { partId: "p1", dayNumber: 1, title: "Draft" },
      "draft",
    );
    expect(issues).toEqual([]);
  });

  it("validates part numbers", () => {
    expect(validatePartInput({ partNumber: 0, title: "X" }, "draft")[0]?.field).toBe("partNumber");
  });
});
