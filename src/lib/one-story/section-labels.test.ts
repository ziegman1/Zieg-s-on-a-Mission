import { describe, expect, it } from "vitest";
import { ONE_STORY_SECTION_LABELS, oneStorySectionLabel } from "./section-labels";

describe("ONE STORY section labels", () => {
  it("uses THE … editorial labels for all six sections", () => {
    expect(ONE_STORY_SECTION_LABELS.lyrics).toBe("THE LYRICS");
    expect(ONE_STORY_SECTION_LABELS.thought).toBe("THE THOUGHT");
    expect(ONE_STORY_SECTION_LABELS.scripture).toBe("THE SCRIPTURE");
    expect(ONE_STORY_SECTION_LABELS.reflection).toBe("THE REFLECTION");
    expect(ONE_STORY_SECTION_LABELS.response).toBe("THE RESPONSE");
    expect(ONE_STORY_SECTION_LABELS.prayer).toBe("THE PRAYER");
    expect(ONE_STORY_SECTION_LABELS["my-response"]).toBe("MY RESPONSE");
  });


  it("falls back for unknown keys", () => {
    expect(oneStorySectionLabel("unknown", "Fallback")).toBe("Fallback");
  });
});
