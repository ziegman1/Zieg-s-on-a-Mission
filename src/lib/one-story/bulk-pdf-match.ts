import { parseDayNumberFromPdfFilename } from "@/lib/one-story/storage-paths";

export type BulkPdfFileInput = {
  name: string;
  size: number;
};

export type BulkPdfMatchRow = {
  filename: string;
  size: number;
  dayNumber: number | null;
  devotionId: string | null;
  devotionTitle: string | null;
  alreadyHasPdf: boolean;
  status: "matched" | "unmatched" | "ambiguous" | "invalid";
  message: string;
};

export type BulkPdfMatchResult = {
  rows: BulkPdfMatchRow[];
  matchedCount: number;
  unmatchedCount: number;
  canConfirm: boolean;
};

export function matchBulkPdfFilenames(
  files: BulkPdfFileInput[],
  devotionals: Array<{
    id: string;
    dayNumber: number;
    title: string;
    pdfPath: string | null;
  }>,
): BulkPdfMatchResult {
  const byDay = new Map<number, typeof devotionals>();
  for (const d of devotionals) {
    const list = byDay.get(d.dayNumber) ?? [];
    list.push(d);
    byDay.set(d.dayNumber, list);
  }

  const claimed = new Set<string>();
  const rows: BulkPdfMatchRow[] = files.map((file) => {
    const dayNumber = parseDayNumberFromPdfFilename(file.name);
    if (dayNumber == null) {
      return {
        filename: file.name,
        size: file.size,
        dayNumber: null,
        devotionId: null,
        devotionTitle: null,
        alreadyHasPdf: false,
        status: "invalid" as const,
        message: "Filename must look like day-001.pdf (or 001.pdf).",
      };
    }
    const candidates = byDay.get(dayNumber) ?? [];
    if (candidates.length === 0) {
      return {
        filename: file.name,
        size: file.size,
        dayNumber,
        devotionId: null,
        devotionTitle: null,
        alreadyHasPdf: false,
        status: "unmatched" as const,
        message: `No devotion for day ${dayNumber} in this part.`,
      };
    }
    if (candidates.length > 1) {
      return {
        filename: file.name,
        size: file.size,
        dayNumber,
        devotionId: null,
        devotionTitle: null,
        alreadyHasPdf: false,
        status: "ambiguous" as const,
        message: `Multiple devotion records for day ${dayNumber}.`,
      };
    }
    const d = candidates[0];
    if (claimed.has(d.id)) {
      return {
        filename: file.name,
        size: file.size,
        dayNumber,
        devotionId: d.id,
        devotionTitle: d.title,
        alreadyHasPdf: Boolean(d.pdfPath),
        status: "ambiguous" as const,
        message: `Day ${dayNumber} already matched by another file.`,
      };
    }
    claimed.add(d.id);
    return {
      filename: file.name,
      size: file.size,
      dayNumber,
      devotionId: d.id,
      devotionTitle: d.title,
      alreadyHasPdf: Boolean(d.pdfPath),
      status: "matched" as const,
      message: d.pdfPath ? "Will replace existing PDF." : "Ready to associate.",
    };
  });

  const matchedCount = rows.filter((r) => r.status === "matched").length;
  const unmatchedCount = rows.length - matchedCount;
  return {
    rows,
    matchedCount,
    unmatchedCount,
    canConfirm: matchedCount > 0 && unmatchedCount === 0,
  };
}
