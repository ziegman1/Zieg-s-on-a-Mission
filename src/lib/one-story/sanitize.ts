/**
 * Safe Markdown-lite for ONE STORY fields.
 * Allows: paragraphs, line breaks, **bold**, *italic*, _italic_, lists.
 * Strips HTML tags and dangerous protocols.
 */

const DANGEROUS_PROTOCOLS = /^(javascript|data|vbscript):/i;

export function stripHtmlTags(input: string): string {
  return input.replace(/<\/?[a-zA-Z][^>]*>/g, "");
}

export function sanitizeOneStoryPlainField(input: string, maxLen = 50_000): string {
  return stripHtmlTags(input).replace(/\r\n/g, "\n").slice(0, maxLen);
}

/** Escape HTML entities for safe insertion into HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function applyInlineMarkdown(escaped: string): string {
  // Bold then italic — operate on already-escaped text so tags we inject are ours.
  let s = escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  s = s.replace(/_([^_\n]+)_/g, "<em>$1</em>");
  return s;
}

/**
 * Convert sanitized Markdown-lite to safe HTML (no raw HTML from author).
 * Preserves blank-line paragraphs and single newlines as <br>.
 */
export function renderOneStoryMarkdownToHtml(raw: string): string {
  const cleaned = sanitizeOneStoryPlainField(raw);
  if (!cleaned.trim()) return "";

  const blocks = cleaned.split(/\n{2,}/);
  const htmlBlocks: string[] = [];

  for (const block of blocks) {
    const lines = block.split("\n");
    const isList = lines.every((l) => /^\s*[-*]\s+/.test(l) || l.trim() === "");
    if (isList && lines.some((l) => l.trim())) {
      const items = lines
        .filter((l) => l.trim())
        .map((l) => {
          const body = l.replace(/^\s*[-*]\s+/, "");
          return `<li>${applyInlineMarkdown(escapeHtml(body))}</li>`;
        })
        .join("");
      htmlBlocks.push(`<ul>${items}</ul>`);
      continue;
    }

    const withBreaks = lines
      .map((line) => applyInlineMarkdown(escapeHtml(line)))
      .join("<br />\n");
    htmlBlocks.push(`<p>${withBreaks}</p>`);
  }

  return htmlBlocks.join("\n");
}

/** Plain text for future email text parts — strips markdown markers lightly. */
export function renderOneStoryMarkdownToPlain(raw: string): string {
  return sanitizeOneStoryPlainField(raw)
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .trim();
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url?.trim()) return false;
  try {
    const u = new URL(url.trim());
    if (DANGEROUS_PROTOCOLS.test(u.protocol)) return false;
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return url.trim().startsWith("/") && !url.trim().startsWith("//");
  }
}
