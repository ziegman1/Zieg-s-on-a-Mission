import { readFileSync } from "node:fs";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ExportJournalEntry } from "@/lib/one-story/account/export/types";

/**
 * In-process PDF builder for personal journal exports.
 * No third-party PDF services, no paid infrastructure, no journal text egress.
 *
 * Uses pdf-lib with an embedded OFL Noto Sans font so accented Latin, Greek,
 * Cyrillic, and other covered scripts render without "?" substitution.
 * Characters outside the embedded font’s glyph coverage remain as font
 * .notdef (visible gap) rather than silent ASCII replacement — callers
 * should not truncate plaintext.
 */

const PAGE_W = 612; // US Letter
const PAGE_H = 792;
const MARGIN_X = 54;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 56;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const PARCHMENT = rgb(0.957, 0.941, 0.91); // #F4F0E8
const ETERNITY = rgb(0.078, 0.106, 0.133); // #141B22
const GRAPHITE = rgb(0.204, 0.212, 0.22); // #343638
const GOLD = rgb(0.714, 0.604, 0.376); // #B69A60
const ASH = rgb(0.553, 0.576, 0.596); // #8D9398
const EARTH = rgb(0.463, 0.231, 0.208); // #763B35

const FONT_FILE = join(
  process.cwd(),
  "src/lib/one-story/account/export/fonts/NotoSans-Regular.ttf",
);

let cachedFontBytes: Uint8Array | null = null;

function loadUnicodeFontBytes(): Uint8Array {
  if (cachedFontBytes) return cachedFontBytes;
  cachedFontBytes = new Uint8Array(readFileSync(FONT_FILE));
  return cachedFontBytes;
}

/** Count code points that lack a real glyph in the embedded Noto Sans font. */
export function countUnsupportedExportGlyphs(text: string, fontBytes?: Uint8Array): number {
  const bytes = fontBytes ?? loadUnicodeFontBytes();
  const font = fontkit.create(bytes);
  let unsupported = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp == null) continue;
    if (cp < 0x20 && cp !== 0x09 && cp !== 0x0a) continue;
    const glyph = font.glyphForCodePoint(cp);
    if (!glyph || glyph.id === 0) unsupported += 1;
  }
  return unsupported;
}

export const PDF_FONT_COVERAGE_WARNING =
  "Some characters in this journal are not available in the embedded export font and may appear blank in the PDF. Download Markdown or JSON for a complete lossless copy. Expanded international font coverage (including CJK) is recorded as a postlaunch improvement.";

function wrapLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const paragraphs = normalized.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(next, fontSize) <= maxWidth) {
        current = next;
        continue;
      }
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        current = word;
      } else {
        // Hard-break overlong tokens without dropping characters.
        let chunk = "";
        for (const ch of word) {
          const tryChunk = chunk + ch;
          if (font.widthOfTextAtSize(tryChunk, fontSize) > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk = tryChunk;
          }
        }
        current = chunk;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

type DrawCtx = {
  doc: PDFDocument;
  page: PDFPage;
  font: PDFFont;
  y: number;
  pageIndex: number;
};

function fillParchment(page: PDFPage) {
  page.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_W,
    height: PAGE_H,
    color: PARCHMENT,
  });
}

function drawPageNumber(page: PDFPage, font: PDFFont, n: number) {
  const label = String(n);
  const w = font.widthOfTextAtSize(label, 9);
  page.drawText(label, {
    x: PAGE_W / 2 - w / 2,
    y: 28,
    size: 9,
    font,
    color: ASH,
  });
}

function newPage(ctx: DrawCtx) {
  drawPageNumber(ctx.page, ctx.font, ctx.pageIndex);
  ctx.page = ctx.doc.addPage([PAGE_W, PAGE_H]);
  fillParchment(ctx.page);
  ctx.y = PAGE_H - MARGIN_TOP;
  ctx.pageIndex += 1;
}

function ensureSpace(ctx: DrawCtx, needed: number) {
  if (ctx.y - needed < MARGIN_BOTTOM) newPage(ctx);
}

function advance(ctx: DrawCtx, dy: number) {
  ctx.y -= dy;
}

function drawText(
  ctx: DrawCtx,
  str: string,
  size: number,
  color: ReturnType<typeof rgb>,
  font: PDFFont = ctx.font,
) {
  ctx.page.drawText(str, {
    x: MARGIN_X,
    y: ctx.y,
    size,
    font,
    color,
  });
}

function drawWrapped(
  ctx: DrawCtx,
  text: string,
  size: number,
  lineHeight: number,
  color: ReturnType<typeof rgb>,
  font: PDFFont = ctx.font,
  indent = 0,
) {
  const lines = wrapLines(text, font, size, CONTENT_W - indent);
  for (const line of lines) {
    ensureSpace(ctx, lineHeight + 2);
    if (line) {
      ctx.page.drawText(line, {
        x: MARGIN_X + indent,
        y: ctx.y,
        size,
        font,
        color,
      });
    }
    advance(ctx, lineHeight);
  }
}

function drawRule(ctx: DrawCtx, color: ReturnType<typeof rgb>, thickness: number) {
  ensureSpace(ctx, 10);
  ctx.page.drawLine({
    start: { x: MARGIN_X, y: ctx.y },
    end: { x: PAGE_W - MARGIN_X, y: ctx.y },
    thickness,
    color,
  });
  advance(ctx, 8);
}

/**
 * Build a branded, print-friendly journal PDF.
 * Never writes to public storage. Does not omit or ASCII-replace characters;
 * unsupported glyphs may render blank, with an explicit coverage warning.
 */
export async function buildJournalPdf(input: {
  displayName: string | null;
  exportedAt: Date;
  order: "narrative" | "chronological";
  entries: ExportJournalEntry[];
}): Promise<{ buffer: Buffer; fontCoverageWarning: string | null }> {
  const fontBytes = loadUnicodeFontBytes();
  let unsupported = 0;
  for (const e of input.entries) {
    unsupported += countUnsupportedExportGlyphs(e.plaintext, fontBytes);
    if (e.title) unsupported += countUnsupportedExportGlyphs(e.title, fontBytes);
    if (e.thought) unsupported += countUnsupportedExportGlyphs(e.thought, fontBytes);
  }
  const fontCoverageWarning =
    unsupported > 0 ? PDF_FONT_COVERAGE_WARNING : null;

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("ONE STORY — My Journey");
  doc.setAuthor("ONE STORY");
  doc.setCreator("ONE STORY journal export");

  const unicodeFont = await doc.embedFont(fontBytes, {
    subset: true,
  });

  const first = doc.addPage([PAGE_W, PAGE_H]);
  fillParchment(first);

  const ctx: DrawCtx = {
    doc,
    page: first,
    font: unicodeFont,
    y: PAGE_H - MARGIN_TOP,
    pageIndex: 1,
  };

  // Cover
  advance(ctx, 80);
  drawText(ctx, "ONE STORY", 11, GOLD);
  advance(ctx, 28);
  ctx.page.drawLine({
    start: { x: MARGIN_X, y: ctx.y + 8 },
    end: { x: MARGIN_X + 72, y: ctx.y + 8 },
    thickness: 1,
    color: GOLD,
  });
  advance(ctx, 36);
  drawText(ctx, "MY JOURNEY", 28, ETERNITY);
  advance(ctx, 36);
  drawWrapped(
    ctx,
    "A personal record of my journey through Scripture.",
    13,
    20,
    GRAPHITE,
  );
  advance(ctx, 24);
  if (input.displayName) {
    drawWrapped(ctx, input.displayName, 12, 18, EARTH);
    advance(ctx, 8);
  }
  drawWrapped(
    ctx,
    `Exported ${input.exportedAt.toISOString().slice(0, 10)}`,
    10,
    14,
    ASH,
  );
  advance(ctx, 12);
  drawWrapped(
    ctx,
    input.order === "narrative"
      ? "Organized in narrative order."
      : "Organized chronologically.",
    10,
    14,
    ASH,
  );
  if (fontCoverageWarning) {
    advance(ctx, 16);
    drawWrapped(ctx, fontCoverageWarning, 10, 14, EARTH);
  }

  let currentPart: string | null = null;
  for (const e of input.entries) {
    const partLabel =
      e.partNumber != null && e.partTitle
        ? `Part ${e.partNumber}: ${e.partTitle}`
        : e.partTitle;

    if (input.order === "narrative" && partLabel && partLabel !== currentPart) {
      currentPart = partLabel;
      ensureSpace(ctx, 48);
      advance(ctx, 20);
      drawRule(ctx, GOLD, 0.7);
      drawWrapped(ctx, partLabel.toUpperCase(), 11, 16, GOLD);
      advance(ctx, 6);
    }

    ensureSpace(ctx, 72);
    advance(ctx, 14);
    const day =
      e.dayNumber != null ? `Day ${String(e.dayNumber).padStart(3, "0")}` : "Day —";
    const title = e.title ?? "A devotion from your journey";
    drawWrapped(ctx, `${day}  ·  ${title}`, 14, 20, ETERNITY);
    drawWrapped(ctx, `Entry date: ${e.updatedAt.slice(0, 10)}`, 9, 12, ASH);
    advance(ctx, 6);

    if (e.thought) {
      // Use the Unicode font for thought text so international characters are not lost.
      drawWrapped(ctx, e.thought, 11, 16, GRAPHITE, ctx.font, 8);
      advance(ctx, 8);
    }

    drawWrapped(ctx, "MY RESPONSE", 10, 14, GOLD);
    advance(ctx, 4);
    drawWrapped(ctx, e.plaintext, 12, 18, GRAPHITE);
    advance(ctx, 8);
    drawRule(ctx, ASH, 0.4);
  }

  if (input.entries.length === 0) {
    ensureSpace(ctx, 40);
    advance(ctx, 24);
    drawWrapped(ctx, "No journal entries in this export scope.", 12, 18, ASH);
  }

  drawPageNumber(ctx.page, ctx.font, ctx.pageIndex);

  const bytes = await doc.save();
  return { buffer: Buffer.from(bytes), fontCoverageWarning };
}
