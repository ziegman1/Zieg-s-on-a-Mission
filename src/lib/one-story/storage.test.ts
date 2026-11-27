import { describe, expect, it } from "vitest";
import {
  ONE_STORY_ASSETS_BUCKET,
  ONE_STORY_AUDIO_MAX_BYTES,
  ONE_STORY_BOOK_PDF_MAX_BYTES,
  ONE_STORY_COVER_MAX_BYTES,
  ONE_STORY_PDF_MAX_BYTES,
  ONE_STORY_STORAGE_PREFIX,
  buildOneStoryAudioPath,
  buildOneStoryBookPdfPath,
  buildOneStoryCoverPath,
  buildOneStoryPdfPath,
  detectCoverMime,
  isJpegMagic,
  isPdfMagic,
  oneStoryAudioMediaPath,
  oneStoryBookPdfMediaPath,
  oneStoryCoverMediaPath,
  oneStoryPdfDownloadPath,
  parseDayNumberFromPdfFilename,
} from "./storage-paths";

describe("one-story storage helpers", () => {
  it("detects PDF magic", () => {
    expect(isPdfMagic(Buffer.from("%PDF-1.4\n"))).toBe(true);
    expect(isPdfMagic(Buffer.from("not-pdf"))).toBe(false);
  });

  it("detects JPEG magic and cover mime", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    expect(isJpegMagic(jpeg)).toBe(true);
    expect(detectCoverMime(jpeg)).toBe("image/jpeg");
  });

  it("namespaces paths under one-story and uses private bucket constant", () => {
    const path = buildOneStoryPdfPath("abc-123");
    expect(path.startsWith(`${ONE_STORY_STORAGE_PREFIX}/devotions/`)).toBe(true);
    expect(path.endsWith(".pdf")).toBe(true);
    expect(ONE_STORY_ASSETS_BUCKET).toBe("one-story-assets");
    expect(buildOneStoryCoverPath("part1", "jpg")).toContain(
      `${ONE_STORY_STORAGE_PREFIX}/parts/part1/cover-`,
    );
    expect(buildOneStoryAudioPath("part1", "mp3")).toBe(
      `${ONE_STORY_STORAGE_PREFIX}/parts/part1/audio.mp3`,
    );
    expect(buildOneStoryBookPdfPath("part1")).toBe(
      `${ONE_STORY_STORAGE_PREFIX}/parts/part1/book.pdf`,
    );
  });

  it("builds authorized download paths instead of public storage URLs", () => {
    expect(oneStoryPdfDownloadPath("dev-1")).toBe("/api/one-story/pdf/dev-1");
    expect(oneStoryCoverMediaPath("part-1")).toBe("/api/one-story/media/cover/part-1");
    expect(oneStoryAudioMediaPath("part-1")).toBe("/api/one-story/media/audio/part-1");
    expect(oneStoryBookPdfMediaPath("part-1")).toBe("/api/one-story/media/book/part-1");
  });

  it("documents upload ceilings", () => {
    expect(ONE_STORY_PDF_MAX_BYTES).toBe(20 * 1024 * 1024);
    expect(ONE_STORY_COVER_MAX_BYTES).toBe(8 * 1024 * 1024);
    expect(ONE_STORY_AUDIO_MAX_BYTES).toBe(40 * 1024 * 1024);
    expect(ONE_STORY_BOOK_PDF_MAX_BYTES).toBe(80 * 1024 * 1024);
  });

  it("parses bulk day PDF filenames", () => {
    expect(parseDayNumberFromPdfFilename("day-001.pdf")).toBe(1);
    expect(parseDayNumberFromPdfFilename("Day_42.pdf")).toBe(42);
    expect(parseDayNumberFromPdfFilename("007.pdf")).toBe(7);
    expect(parseDayNumberFromPdfFilename("notes.pdf")).toBeNull();
  });
});
