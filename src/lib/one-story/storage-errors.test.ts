import { describe, expect, it } from "vitest";
import { mapOneStoryStorageErrorMessage } from "./storage-errors";

describe("mapOneStoryStorageErrorMessage", () => {
  it("mentions one-story-assets and never newsletter-assets on missing bucket", () => {
    const msg = mapOneStoryStorageErrorMessage("Bucket not found", "404", "image");
    expect(msg).toContain("one-story-assets");
    expect(msg).not.toContain("newsletter-assets");
  });

  it("maps audio mime rejection", () => {
    expect(
      mapOneStoryStorageErrorMessage("mime type audio/mp4 is not allowed", "400", "audio"),
    ).toContain("M4A");
  });
});
