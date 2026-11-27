import type { ExportJournalEntry } from "@/lib/one-story/account/export/types";

export function buildJournalJson(input: {
  displayName: string | null;
  email: string | null;
  exportedAt: Date;
  order: "narrative" | "chronological";
  scope: unknown;
  entries: ExportJournalEntry[];
}): string {
  const payload = {
    schema: "one-story.journal-export",
    version: "1.0.0",
    exportedAt: input.exportedAt.toISOString(),
    order: input.order,
    scope: input.scope,
    reader: {
      displayName: input.displayName,
      // Email included only when caller supplies it (owner export).
      email: input.email,
    },
    entryCount: input.entries.length,
    entries: input.entries.map((e) => ({
      id: e.id,
      devotionId: e.devotionId,
      dayNumber: e.dayNumber,
      title: e.title,
      partNumber: e.partNumber,
      partTitle: e.partTitle,
      thought: e.thought,
      devotionAvailable: e.devotionAvailable,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      myResponse: e.plaintext,
    })),
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}
