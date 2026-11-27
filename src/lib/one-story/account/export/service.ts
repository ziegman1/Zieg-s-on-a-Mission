import "server-only";

import {
  isOneStoryAccountManagementEnabled,
  ONE_STORY_EXPORT_MAX_ENTRIES,
} from "@/lib/one-story/account/config";
import { collectExportEntries } from "@/lib/one-story/account/export/entries";
import { buildJournalJson } from "@/lib/one-story/account/export/json";
import { buildJournalMarkdown } from "@/lib/one-story/account/export/markdown";
import { buildJournalPdf } from "@/lib/one-story/account/export/pdf";
import { checkJournalExportRateLimit } from "@/lib/one-story/account/export/rate-limit";
import type {
  JournalExportFormat,
  JournalExportOrder,
  JournalExportPreview,
  JournalExportResult,
  JournalExportScope,
} from "@/lib/one-story/account/export/types";
import { sessionHasFreshAuth } from "@/lib/one-story/account/sessions";
import { isOneStoryJournalEnabled } from "@/lib/one-story/journal/config";

function safeFilename(base: string, ext: string): string {
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-");
  return `${cleaned}.${ext}`;
}

export async function previewJournalExport(input: {
  readerId: string;
  scope: JournalExportScope;
  order: JournalExportOrder;
  forceMock?: boolean;
  readerSession?: Parameters<typeof collectExportEntries>[0]["readerSession"];
  previewCatalog?: Parameters<typeof collectExportEntries>[0]["previewCatalog"];
}): Promise<JournalExportPreview | null> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) return null;
  if (!isOneStoryJournalEnabled() && !input.forceMock) return null;
  const { preview } = await collectExportEntries(input);
  return preview;
}

/**
 * Build a journal export for the authenticated owner.
 * Full-journal (scope: all) requires fresh authentication.
 */
export async function exportJournalForReader(input: {
  readerId: string;
  sessionId: string;
  format: JournalExportFormat;
  scope: JournalExportScope;
  order: JournalExportOrder;
  displayName: string | null;
  email: string | null;
  forceMock?: boolean;
  skipRateLimit?: boolean;
  readerSession?: Parameters<typeof collectExportEntries>[0]["readerSession"];
  previewCatalog?: Parameters<typeof collectExportEntries>[0]["previewCatalog"];
}): Promise<JournalExportResult> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return {
      ok: false,
      error: "Account management is not available.",
      status: 503,
      code: "disabled",
    };
  }
  if (!isOneStoryJournalEnabled() && !input.forceMock) {
    return {
      ok: false,
      error: "Journaling is not available.",
      status: 503,
      code: "disabled",
    };
  }

  if (input.scope.kind === "all") {
    const fresh = await sessionHasFreshAuth({
      sessionId: input.sessionId,
      forceMock: input.forceMock,
    });
    if (!fresh) {
      return {
        ok: false,
        error: "Please re-verify your sign-in before exporting your complete journal.",
        status: 401,
        code: "fresh_auth",
      };
    }
  }

  if (!input.skipRateLimit && !input.forceMock) {
    const rl = await checkJournalExportRateLimit(input.readerId);
    if (!rl.ok) {
      return {
        ok: false,
        error: "Too many export requests. Please try again later.",
        status: 429,
        code: "rate_limited",
        retryAfterSec: rl.retryAfterSec,
      };
    }
  }

  const { entries, preview } = await collectExportEntries({
    readerId: input.readerId,
    scope: input.scope,
    order: input.order,
    forceMock: input.forceMock,
    readerSession: input.readerSession,
    previewCatalog: input.previewCatalog,
  });

  if (preview.exceedsLimit && input.scope.kind === "all") {
    return {
      ok: false,
      error: `Your journal has more than ${ONE_STORY_EXPORT_MAX_ENTRIES} entries. Please export by part or date range (segmented export).`,
      status: 413,
      code: "too_large",
    };
  }

  const exportedAt = new Date();
  const dateStamp = exportedAt.toISOString().slice(0, 10);

  if (input.format === "markdown") {
    const body = buildJournalMarkdown({
      displayName: input.displayName,
      exportedAt,
      order: input.order,
      entries,
    });
    return {
      ok: true,
      format: "markdown",
      filename: safeFilename(`one-story-journal-${dateStamp}`, "md"),
      mimeType: "text/markdown; charset=utf-8",
      body,
      entryCount: entries.length,
    };
  }

  if (input.format === "json") {
    const body = buildJournalJson({
      displayName: input.displayName,
      email: input.email,
      exportedAt,
      order: input.order,
      scope: input.scope,
      entries,
    });
    return {
      ok: true,
      format: "json",
      filename: safeFilename(`one-story-journal-${dateStamp}`, "json"),
      mimeType: "application/json; charset=utf-8",
      body,
      entryCount: entries.length,
    };
  }

  // PDF (Unicode-capable embedded font; server-only)
  const pdf = await buildJournalPdf({
    displayName: input.displayName,
    exportedAt,
    order: input.order,
    entries,
  });
  return {
    ok: true,
    format: "pdf",
    filename: safeFilename(`one-story-journal-${dateStamp}`, "pdf"),
    mimeType: "application/pdf",
    body: pdf.buffer,
    entryCount: entries.length,
    fontCoverageWarning: pdf.fontCoverageWarning ?? undefined,
  };
}
