import { describe, expect, it } from "vitest";
import { matchBulkPdfFilenames } from "./bulk-pdf-match";

describe("matchBulkPdfFilenames", () => {
  const devotionals = [
    { id: "d1", dayNumber: 1, title: "Begin", pdfPath: null },
    { id: "d2", dayNumber: 2, title: "Continue", pdfPath: "one-story/devotions/d2/x.pdf" },
  ];

  it("matches day-NNN filenames and requires clean confirmation", () => {
    const result = matchBulkPdfFilenames(
      [
        { name: "day-001.pdf", size: 100 },
        { name: "day-002.pdf", size: 200 },
      ],
      devotionals,
    );
    expect(result.matchedCount).toBe(2);
    expect(result.canConfirm).toBe(true);
    expect(result.rows[1].alreadyHasPdf).toBe(true);
    expect(result.rows[1].message).toContain("replace");
  });

  it("blocks confirmation when any file is unmatched", () => {
    const result = matchBulkPdfFilenames(
      [
        { name: "day-001.pdf", size: 100 },
        { name: "day-099.pdf", size: 100 },
      ],
      devotionals,
    );
    expect(result.canConfirm).toBe(false);
    expect(result.unmatchedCount).toBe(1);
  });
});
