/** HTML escape for email templates — never trust imported or subscriber fields. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Normalize newlines; preserve meaningful blank-line paragraph breaks. */
export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

/**
 * Preview / preheader text from THE THOUGHT.
 * Preserves wording; only collapses whitespace runs and soft-truncates.
 */
export function buildPreviewText(thought: string, maxLen = 140): string {
  const collapsed = normalizeNewlines(thought)
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n+/g, " ")
    .trim();
  if (collapsed.length <= maxLen) return collapsed;
  const slice = collapsed.slice(0, maxLen - 1);
  const cut = slice.replace(/\s+\S*$/, "").trimEnd();
  return `${cut || slice.trimEnd()}…`;
}
