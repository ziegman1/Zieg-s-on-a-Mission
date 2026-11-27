export type JournalExportOrder = "narrative" | "chronological";

export type JournalExportFormat = "pdf" | "markdown" | "json";

export type JournalExportScope =
  | { kind: "all" }
  | { kind: "part"; partId: string }
  | { kind: "dayRange"; fromDay: number; toDay: number }
  | { kind: "dateRange"; from: string; to: string }; // ISO date (YYYY-MM-DD)

export type ExportJournalEntry = {
  id: string;
  devotionId: string;
  plaintext: string;
  createdAt: string;
  updatedAt: string;
  dayNumber: number | null;
  title: string | null;
  thought: string | null;
  partId: string | null;
  partNumber: number | null;
  partTitle: string | null;
  /** False when devotion is archived/unpublished — titles use neutral labels. */
  devotionAvailable: boolean;
};

export type JournalExportPreview = {
  entryCount: number;
  order: JournalExportOrder;
  scope: JournalExportScope;
  exceedsLimit: boolean;
  limit: number;
  partSummary: Array<{ partTitle: string; count: number }>;
};

export type JournalExportResult =
  | {
      ok: true;
      format: JournalExportFormat;
      filename: string;
      mimeType: string;
      body: Buffer | string;
      entryCount: number;
      segmented?: boolean;
      segmentNote?: string;
      /** Present when PDF font coverage is incomplete for some characters. */
      fontCoverageWarning?: string;
    }
  | {
      ok: false;
      error: string;
      status: number;
      code?:
        | "disabled"
        | "fresh_auth"
        | "too_large"
        | "rate_limited"
        | "empty"
        | "invalid";
      retryAfterSec?: number;
    };

export const PERSONAL_DATA_EXPORT_VERSION = "1.0.0" as const;
