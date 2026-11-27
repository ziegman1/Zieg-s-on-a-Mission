import { formatDayNumber } from "./day-url";
import {
  renderOneStoryMarkdownToHtml,
  renderOneStoryMarkdownToPlain,
} from "./sanitize";
import { oneStoryDayHref, type OneStorySurface } from "./site";
import { oneStoryPdfDownloadPath } from "./storage-paths";
import type { OneStoryDevotionRecord, OneStoryPartRecord, OneStoryScripturePassage } from "./types";

export type OneStoryRenderFormat = "web" | "email-html" | "email-plain";

export type OneStoryStructuredContent = {
  dayNumber: number;
  dayLabel: string;
  path: string;
  title: string;
  partNumber: number | null;
  partTitle: string | null;
  partSlug: string | null;
  lyrics: string;
  thought: string;
  scripture: OneStoryScripturePassage[];
  reflection: string;
  response: string;
  prayer: string;
  pdfUrl: string | null;
  contentVersion: number;
};

export function toStructuredContent(
  devotion: OneStoryDevotionRecord,
  part?: Pick<OneStoryPartRecord, "partNumber" | "title" | "slug"> | null,
  surface: OneStorySurface = "zoam",
): OneStoryStructuredContent {
  return {
    dayNumber: devotion.dayNumber,
    dayLabel: `Day ${formatDayNumber(devotion.dayNumber)}`,
    path: oneStoryDayHref(devotion.dayNumber, surface),
    title: devotion.title,
    partNumber: part?.partNumber ?? devotion.part?.partNumber ?? null,
    partTitle: part?.title ?? devotion.part?.title ?? null,
    partSlug: part?.slug ?? devotion.part?.slug ?? null,
    lyrics: devotion.lyrics,
    thought: devotion.thought,
    scripture: devotion.scripture,
    reflection: devotion.reflection,
    response: devotion.response,
    prayer: devotion.prayer,
    // Prefer authorized app route over any legacy public storage URL in pdfUrl.
    pdfUrl: devotion.pdfPath ? oneStoryPdfDownloadPath(devotion.id) : null,
    contentVersion: devotion.contentVersion,
  };
}

export type OneStoryRenderedSection = {
  key: string;
  label: string;
  html: string;
  plain: string;
};

/** Shared structured render — web now; email adapters reuse the same source. */
export function renderOneStorySections(
  content: OneStoryStructuredContent,
  format: OneStoryRenderFormat = "web",
): OneStoryRenderedSection[] {
  void format; // Reserved for email-html / email-plain adapters in Phase 3.
  const scriptureHtml = content.scripture
    .map((p) => {
      const ref = renderOneStoryMarkdownToHtml(p.reference).replace(/^<p>|<\/p>$/g, "");
      const body = renderOneStoryMarkdownToHtml(p.text);
      const tr = p.translation
        ? `<span class="os-translation"> (${escapeSimple(p.translation)})</span>`
        : "";
      return `<div class="os-passage"><p class="os-passage-ref"><strong>${ref}</strong>${tr}</p>${body}</div>`;
    })
    .join("\n");

  const scripturePlain = content.scripture
    .map((p) => {
      const tr = p.translation ? ` (${p.translation})` : "";
      return `${p.reference}${tr}\n${renderOneStoryMarkdownToPlain(p.text)}`;
    })
    .join("\n\n");

  return [
    { key: "lyrics", label: "Lyrics", html: renderOneStoryMarkdownToHtml(content.lyrics), plain: renderOneStoryMarkdownToPlain(content.lyrics) },
    { key: "thought", label: "Thought", html: renderOneStoryMarkdownToHtml(content.thought), plain: renderOneStoryMarkdownToPlain(content.thought) },
    { key: "scripture", label: "Scripture", html: scriptureHtml, plain: scripturePlain },
    { key: "reflection", label: "Reflection", html: renderOneStoryMarkdownToHtml(content.reflection), plain: renderOneStoryMarkdownToPlain(content.reflection) },
    { key: "response", label: "Response", html: renderOneStoryMarkdownToHtml(content.response), plain: renderOneStoryMarkdownToPlain(content.response) },
    { key: "prayer", label: "Prayer", html: renderOneStoryMarkdownToHtml(content.prayer), plain: renderOneStoryMarkdownToPlain(content.prayer) },
  ];
}

function escapeSimple(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
