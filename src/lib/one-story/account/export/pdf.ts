import type { ExportJournalEntry } from "@/lib/one-story/account/export/types";

/**
 * In-process PDF builder for personal journal exports.
 * No third-party PDF services, no paid infrastructure, no journal text egress.
 *
 * Uses PDF built-in fonts (Times-Roman / Helvetica). Temporary objects live only
 * in memory for the request; nothing is written to public storage.
 */

type RGB = [number, number, number];

const PAGE_W = 612; // US Letter
const PAGE_H = 792;
const MARGIN_X = 54;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 56;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const PARCHMENT: RGB = [0.957, 0.941, 0.91]; // #F4F0E8
const ETERNITY: RGB = [0.078, 0.106, 0.133]; // #141B22
const GRAPHITE: RGB = [0.204, 0.212, 0.22]; // #343638
const GOLD: RGB = [0.714, 0.604, 0.376]; // #B69A60
const ASH: RGB = [0.553, 0.576, 0.596]; // #8D9398
const EARTH: RGB = [0.463, 0.231, 0.208]; // #763B35

function pdfEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/\r/g, "")
    .replace(/[^\x09\x20-\x7E\u00A0-\u00FF]/g, (ch) => {
      // WinAnsi approx: drop unsupported beyond Latin-1 for built-in fonts
      const code = ch.charCodeAt(0);
      if (code <= 0xff) return ch;
      return "?";
    });
}

/** Approximate width in PDF points for Times-Roman / Helvetica at size. */
function measure(text: string, fontSize: number, font: "Times-Roman" | "Helvetica" | "Times-Bold" | "Helvetica-Oblique"): number {
  // Crude average advance — sufficient for wrapping.
  const avg = font.startsWith("Helvetica") ? 0.5 : 0.48;
  return text.length * fontSize * avg;
}

function wrapLines(
  text: string,
  fontSize: number,
  maxWidth: number,
  font: "Times-Roman" | "Helvetica" | "Times-Bold" | "Helvetica-Oblique" = "Times-Roman",
): string[] {
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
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
      if (measure(next, fontSize, font) <= maxWidth) {
        current = next;
      } else {
        if (current) lines.push(current);
        // Hard-break overlong tokens
        if (measure(word, fontSize, font) > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            const tryChunk = chunk + ch;
            if (measure(tryChunk, fontSize, font) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk = tryChunk;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

type PageContent = {
  streams: string[];
};

class PdfDoc {
  private pages: PageContent[] = [];
  private page: PageContent | null = null;
  private y = 0;

  beginPage() {
    this.page = { streams: [] };
    this.pages.push(this.page);
    this.y = PAGE_H - MARGIN_TOP;
    // Parchment background
    this.rect(0, 0, PAGE_W, PAGE_H, PARCHMENT, true);
  }

  ensureSpace(needed: number) {
    if (!this.page) this.beginPage();
    if (this.y - needed < MARGIN_BOTTOM) {
      this.beginPage();
    }
  }

  private push(ops: string) {
    if (!this.page) this.beginPage();
    this.page!.streams.push(ops);
  }

  rect(x: number, y: number, w: number, h: number, rgb: RGB, fill: boolean) {
    const [r, g, b] = rgb;
    this.push(
      `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg\n${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re\n${fill ? "f" : "S"}\n`,
    );
  }

  line(x1: number, y1: number, x2: number, y2: number, rgb: RGB, width = 0.6) {
    const [r, g, b] = rgb;
    this.push(
      `${width.toFixed(2)} w\n${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG\n${x1.toFixed(2)} ${y1.toFixed(2)} m\n${x2.toFixed(2)} ${y2.toFixed(2)} l\nS\n`,
    );
  }

  text(
    str: string,
    x: number,
    y: number,
    fontSize: number,
    rgb: RGB,
    font: "Times-Roman" | "Helvetica" | "Times-Bold" | "Helvetica-Oblique" = "Times-Roman",
  ) {
    const [r, g, b] = rgb;
    const fontKey =
      font === "Times-Bold"
        ? "F2"
        : font === "Helvetica"
          ? "F3"
          : font === "Helvetica-Oblique"
            ? "F4"
            : "F1";
    this.push(
      `BT\n/${fontKey} ${fontSize} Tf\n${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg\n1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm\n(${pdfEscape(str)}) Tj\nET\n`,
    );
  }

  drawWrapped(
    text: string,
    fontSize: number,
    lineHeight: number,
    rgb: RGB,
    font: "Times-Roman" | "Helvetica" | "Times-Bold" | "Helvetica-Oblique" = "Times-Roman",
    indent = 0,
  ) {
    const lines = wrapLines(text, fontSize, CONTENT_W - indent, font);
    for (const line of lines) {
      this.ensureSpace(lineHeight);
      if (line) {
        this.text(line, MARGIN_X + indent, this.y, fontSize, rgb, font);
      }
      this.y -= lineHeight;
    }
  }

  advance(pts: number) {
    this.ensureSpace(pts);
    this.y -= pts;
  }

  getY() {
    return this.y;
  }

  setY(y: number) {
    this.y = y;
  }

  build(): Buffer {
    this.pages.forEach((page, i) => {
      const label = `${i + 1}`;
      const [r, g, b] = ASH;
      page.streams.push(
        `BT\n/F3 9 Tf\n${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg\n1 0 0 1 ${(PAGE_W / 2 - 4).toFixed(2)} 28 Tm\n(${pdfEscape(label)}) Tj\nET\n`,
      );
    });

    return assemblePdf({
      fontBodies: [
        "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>",
      ],
      pages: this.pages.map((p) => p.streams.join("")),
    });
  }
}

function assemblePdf(input: { fontBodies: string[]; pages: string[] }): Buffer {
  const objs: Buffer[] = [];
  const add = (content: string | Buffer): number => {
    objs.push(typeof content === "string" ? Buffer.from(content, "utf8") : content);
    return objs.length; // 1-based id
  };

  // Reserve: we'll build catalog last conceptually but assign ids in order:
  // 1 catalog, 2 pages, 3-6 fonts, then alternating content/page... 
  // Actually: 1=catalog, 2=pages, 3..6 fonts, then for each page: content, page dict

  const catalogId = 1;
  const pagesId = 2;
  const fontIds = [3, 4, 5, 6];
  // Pre-size
  while (objs.length < 6) objs.push(Buffer.alloc(0));

  objs[fontIds[0]! - 1] = Buffer.from(input.fontBodies[0]!, "utf8");
  objs[fontIds[1]! - 1] = Buffer.from(input.fontBodies[1]!, "utf8");
  objs[fontIds[2]! - 1] = Buffer.from(input.fontBodies[2]!, "utf8");
  objs[fontIds[3]! - 1] = Buffer.from(input.fontBodies[3]!, "utf8");

  const pageIds: number[] = [];
  for (const stream of input.pages) {
    const contentId = add(
      Buffer.concat([
        Buffer.from(`<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n`, "utf8"),
        Buffer.from(stream, "utf8"),
        Buffer.from("\nendstream", "utf8"),
      ]),
    );
    const pageId = add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontIds[0]} 0 R /F2 ${fontIds[1]} 0 R /F3 ${fontIds[2]} 0 R /F4 ${fontIds[3]} 0 R >> >> >>`,
    );
    pageIds.push(pageId);
  }

  objs[pagesId - 1] = Buffer.from(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`,
    "utf8",
  );
  objs[catalogId - 1] = Buffer.from(
    `<< /Type /Catalog /Pages ${pagesId} 0 R >>`,
    "utf8",
  );

  // Serialize
  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "binary")];
  const offsets: number[] = [0];
  let pos = parts[0]!.length;
  for (let i = 0; i < objs.length; i += 1) {
    offsets.push(pos);
    const header = Buffer.from(`${i + 1} 0 obj\n`, "utf8");
    const end = Buffer.from("\nendobj\n", "utf8");
    parts.push(header, objs[i]!, end);
    pos += header.length + objs[i]!.length + end.length;
  }
  const xrefPos = pos;
  const xrefLines = [`xref\n0 ${objs.length + 1}\n`, "0000000000 65535 f \n"];
  for (let i = 1; i <= objs.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  const xref = Buffer.from(xrefLines.join(""), "utf8");
  parts.push(xref);
  parts.push(
    Buffer.from(
      `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`,
      "utf8",
    ),
  );
  return Buffer.concat(parts);
}

export function buildJournalPdf(input: {
  displayName: string | null;
  exportedAt: Date;
  order: "narrative" | "chronological";
  entries: ExportJournalEntry[];
}): Buffer {
  const doc = new PdfDoc();

  // Cover
  doc.beginPage();
  doc.advance(80);
  doc.text("ONE STORY", MARGIN_X, doc.getY(), 11, GOLD, "Helvetica");
  doc.advance(28);
  doc.line(MARGIN_X, doc.getY() + 8, MARGIN_X + 72, doc.getY() + 8, GOLD, 1);
  doc.advance(36);
  doc.text("MY JOURNEY", MARGIN_X, doc.getY(), 28, ETERNITY, "Times-Bold");
  doc.advance(36);
  doc.drawWrapped(
    "A personal record of my journey through Scripture.",
    13,
    20,
    GRAPHITE,
    "Times-Roman",
  );
  doc.advance(24);
  if (input.displayName) {
    doc.drawWrapped(input.displayName, 12, 18, EARTH, "Times-Roman");
    doc.advance(8);
  }
  doc.drawWrapped(
    `Exported ${input.exportedAt.toISOString().slice(0, 10)}`,
    10,
    14,
    ASH,
    "Helvetica",
  );
  doc.advance(12);
  doc.drawWrapped(
    input.order === "narrative" ? "Organized in narrative order." : "Organized chronologically.",
    10,
    14,
    ASH,
    "Helvetica",
  );

  // Entries
  let currentPart: string | null = null;
  for (const e of input.entries) {
    const partLabel =
      e.partNumber != null && e.partTitle
        ? `Part ${e.partNumber}: ${e.partTitle}`
        : e.partTitle;

    if (input.order === "narrative" && partLabel && partLabel !== currentPart) {
      currentPart = partLabel;
      doc.ensureSpace(48);
      doc.advance(20);
      doc.line(MARGIN_X, doc.getY() + 4, PAGE_W - MARGIN_X, doc.getY() + 4, GOLD, 0.7);
      doc.advance(18);
      doc.drawWrapped(partLabel.toUpperCase(), 11, 16, GOLD, "Helvetica");
      doc.advance(6);
    }

    doc.ensureSpace(72);
    doc.advance(14);
    const day =
      e.dayNumber != null ? `Day ${String(e.dayNumber).padStart(3, "0")}` : "Day —";
    const title = e.title ?? "A devotion from your journey";
    doc.drawWrapped(`${day}  ·  ${title}`, 14, 20, ETERNITY, "Times-Bold");
    doc.drawWrapped(
      `Entry date: ${e.updatedAt.slice(0, 10)}`,
      9,
      12,
      ASH,
      "Helvetica",
    );
    doc.advance(6);

    if (e.thought) {
      doc.drawWrapped(e.thought, 11, 16, GRAPHITE, "Helvetica-Oblique", 8);
      doc.advance(8);
    }

    doc.drawWrapped("MY RESPONSE", 10, 14, GOLD, "Helvetica");
    doc.advance(4);
    doc.drawWrapped(e.plaintext, 12, 18, GRAPHITE, "Times-Roman");
    doc.advance(8);
    doc.line(MARGIN_X, doc.getY() + 2, PAGE_W - MARGIN_X, doc.getY() + 2, ASH, 0.4);
  }

  if (input.entries.length === 0) {
    doc.ensureSpace(40);
    doc.advance(24);
    doc.drawWrapped("No journal entries in this export scope.", 12, 18, ASH, "Times-Roman");
  }

  return doc.build();
}
