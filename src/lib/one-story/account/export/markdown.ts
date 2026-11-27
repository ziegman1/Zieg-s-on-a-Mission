import type { ExportJournalEntry } from "@/lib/one-story/account/export/types";

function formatDate(iso: string): string {
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return iso;
  }
}

/**
 * Portable Markdown journal. Preserves paragraph breaks and Unicode.
 */
export function buildJournalMarkdown(input: {
  displayName: string | null;
  exportedAt: Date;
  order: "narrative" | "chronological";
  entries: ExportJournalEntry[];
}): string {
  const lines: string[] = [];
  lines.push("# ONE STORY");
  lines.push("");
  lines.push("## MY JOURNEY");
  lines.push("");
  lines.push("A personal record of my journey through Scripture.");
  lines.push("");
  if (input.displayName) {
    lines.push(`**${input.displayName}**`);
    lines.push("");
  }
  lines.push(`Exported: ${input.exportedAt.toISOString().slice(0, 10)}`);
  lines.push("");
  lines.push(`Order: ${input.order}`);
  lines.push("");
  lines.push("---");
  lines.push("");

  let currentPart: string | null = null;
  for (const e of input.entries) {
    const partLabel =
      e.partNumber != null && e.partTitle
        ? `Part ${e.partNumber}: ${e.partTitle}`
        : e.partTitle;

    if (input.order === "narrative" && partLabel && partLabel !== currentPart) {
      currentPart = partLabel;
      lines.push(`## ${partLabel}`);
      lines.push("");
    }

    const day =
      e.dayNumber != null ? `Day ${String(e.dayNumber).padStart(3, "0")}` : "Day —";
    const title = e.title ?? "A devotion from your journey";
    lines.push(`### ${day} — ${title}`);
    lines.push("");
    lines.push(`*Entry date: ${formatDate(e.updatedAt)}*`);
    lines.push("");

    if (e.thought) {
      lines.push("> " + e.thought.split(/\r?\n/).join("\n> "));
      lines.push("");
    }

    lines.push("#### MY RESPONSE");
    lines.push("");
    lines.push(e.plaintext.replace(/\r\n/g, "\n"));
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  if (input.entries.length === 0) {
    lines.push("_No journal entries in this export scope._");
    lines.push("");
  }

  return lines.join("\n");
}
