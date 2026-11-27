import { normalizeScripturePassages } from "./scripture";
import { sanitizeOneStoryPlainField } from "./sanitize";
import { defaultDevotionSlug } from "./slug";
import type { OneStoryScripturePassage } from "./types";

export type ParsedImportPartHint = {
  partNumber: number;
  title: string;
  introduction: string;
};

export type ParsedImportDevotion = {
  dayNumber: number;
  title: string;
  lyrics: string;
  thought: string;
  scriptureRaw: string;
  scripture: OneStoryScripturePassage[];
  reflection: string;
  response: string;
  prayer: string;
  unrecognizedSections: { heading: string; body: string }[];
  missingRequired: string[];
  sourceStartLine: number;
};

export type MarkdownImportParseResult = {
  partHint: ParsedImportPartHint | null;
  leadingUnrecognized: string[];
  devotions: ParsedImportDevotion[];
  trailingUnrecognized: string[];
  warnings: string[];
};

const SECTION_ALIASES: Record<string, keyof Pick<
  ParsedImportDevotion,
  "lyrics" | "thought" | "scriptureRaw" | "reflection" | "response" | "prayer"
>> = {
  lyrics: "lyrics",
  song: "lyrics",
  "song lyrics": "lyrics",
  thought: "thought",
  thoughts: "thought",
  scripture: "scriptureRaw",
  scriptures: "scriptureRaw",
  bible: "scriptureRaw",
  word: "scriptureRaw",
  reflection: "reflection",
  reflections: "reflection",
  response: "response",
  responses: "response",
  application: "response",
  prayer: "prayer",
  prayers: "prayer",
  "closing prayer": "prayer",
};

const REQUIRED_FOR_PUBLISH = [
  "lyrics",
  "thought",
  "scripture",
  "reflection",
  "response",
  "prayer",
] as const;

function normalizeHeading(raw: string): string {
  return raw
    .replace(/^#+\s*/, "")
    .replace(/:$/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function parsePartHeading(line: string): { partNumber: number; title: string } | null {
  const m = line.match(/^#\s*Part\s+(\d+)\s*[:—–-]\s*(.+)$/i)
    || line.match(/^#\s*Part\s+(\d+)\s*$/i);
  if (!m) return null;
  return {
    partNumber: Number.parseInt(m[1], 10),
    title: (m[2] ?? `Part ${m[1]}`).trim(),
  };
}

function parseDayHeading(line: string): { dayNumber: number; title: string } | null {
  const m =
    line.match(/^##\s*Day\s+(\d+)\s*[:—–-]\s*(.+)$/i) ||
    line.match(/^##\s*Day\s+(\d+)\s+(.+)$/i) ||
    line.match(/^##\s*Day\s+(\d+)\s*$/i);
  if (!m) return null;
  return {
    dayNumber: Number.parseInt(m[1], 10),
    title: (m[2] ?? `Day ${m[1]}`).trim(),
  };
}

/** Parse scripture block: **Ref** (Translation) then body paragraphs. */
export function parseScriptureBlock(raw: string): OneStoryScripturePassage[] {
  const text = sanitizeOneStoryPlainField(raw);
  if (!text.trim()) return [];

  const passages: OneStoryScripturePassage[] = [];
  const chunks = text.split(/\n(?=\*\*[^*\n]+\*\*)/);
  let order = 0;

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const headerMatch = trimmed.match(/^\*\*([^*]+)\*\*(?:\s*\(([^)]+)\))?\s*\n?([\s\S]*)$/);
    if (headerMatch) {
      order += 1;
      passages.push({
        reference: headerMatch[1].trim(),
        translation: headerMatch[2]?.trim() || undefined,
        text: (headerMatch[3] ?? "").trim(),
        order,
      });
      continue;
    }
    // Fallback: first line as reference if short
    const lines = trimmed.split("\n");
    const first = lines[0]?.trim() ?? "";
    if (first.length < 80 && lines.length > 1) {
      order += 1;
      passages.push({
        reference: first.replace(/^\*+|\*+$/g, ""),
        text: lines.slice(1).join("\n").trim(),
        order,
      });
    } else {
      order += 1;
      passages.push({
        reference: `Passage ${order}`,
        text: trimmed,
        order,
      });
    }
  }

  return normalizeScripturePassages(passages);
}

function finalizeDevotion(
  draft: {
    dayNumber: number;
    title: string;
    lyrics: string;
    thought: string;
    scriptureRaw: string;
    reflection: string;
    response: string;
    prayer: string;
    unrecognizedSections: { heading: string; body: string }[];
    sourceStartLine: number;
  },
): ParsedImportDevotion {
  const scripture = parseScriptureBlock(draft.scriptureRaw);
  const missingRequired: string[] = [];
  for (const key of REQUIRED_FOR_PUBLISH) {
    if (key === "scripture") {
      if (!scripture.some((p) => p.reference.trim() && p.text.trim())) {
        missingRequired.push("scripture");
      }
    } else if (!draft[key].trim()) {
      missingRequired.push(key);
    }
  }
  return {
    ...draft,
    scripture,
    missingRequired,
  };
}

/**
 * Parse one or more ONE STORY Markdown devotions.
 * Never invents content; reports unrecognized headings.
 */
export function parseOneStoryMarkdown(markdown: string): MarkdownImportParseResult {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const warnings: string[] = [];
  const leadingUnrecognized: string[] = [];
  const trailingUnrecognized: string[] = [];
  let partHint: ParsedImportPartHint | null = null;
  const partIntroLines: string[] = [];

  type SectionKey =
    | "lyrics"
    | "thought"
    | "scriptureRaw"
    | "reflection"
    | "response"
    | "prayer"
    | "unrecognized";

  type WorkingDevotion = {
    dayNumber: number;
    title: string;
    lyrics: string;
    thought: string;
    scriptureRaw: string;
    reflection: string;
    response: string;
    prayer: string;
    unrecognizedSections: { heading: string; body: string }[];
    sourceStartLine: number;
    activeSection: SectionKey | null;
    activeUnrecognizedHeading: string | null;
  };

  /** Box defeats overly aggressive control-flow narrowing across the line loop. */
  const state: { current: WorkingDevotion | null } = { current: null };

  const finished: ParsedImportDevotion[] = [];
  let seenDay = false;

  const flushSectionBuffer = (buf: string[], into: WorkingDevotion) => {
    if (!into.activeSection) return;
    const body = buf.join("\n").replace(/^\n+|\n+$/g, "");
    if (into.activeSection === "unrecognized") {
      into.unrecognizedSections.push({
        heading: into.activeUnrecognizedHeading ?? "Unknown",
        body,
      });
    } else {
      const key = into.activeSection;
      into[key] = into[key] ? `${into[key]}\n\n${body}`.trim() : body;
    }
  };

  let sectionBuf: string[] = [];

  const closeCurrent = () => {
    if (!state.current) return;
    flushSectionBuffer(sectionBuf, state.current);
    finished.push(finalizeDevotion(state.current));
    state.current = null;
    sectionBuf = [];
  };

  const startDevotion = (dayNumber: number, title: string, lineNo: number) => {
    closeCurrent();
    seenDay = true;
    state.current = {
      dayNumber,
      title,
      lyrics: "",
      thought: "",
      scriptureRaw: "",
      reflection: "",
      response: "",
      prayer: "",
      unrecognizedSections: [],
      sourceStartLine: lineNo,
      activeSection: null,
      activeUnrecognizedHeading: null,
    };
    sectionBuf = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;

    if (line.startsWith("# ") && !line.startsWith("## ")) {
      const part = parsePartHeading(line);
      if (part) {
        closeCurrent();
        partHint = {
          partNumber: part.partNumber,
          title: part.title,
          introduction: "",
        };
        continue;
      }
      if (!seenDay && partHint) {
        partIntroLines.push(line.replace(/^#\s*/, ""));
        continue;
      }
      if (!seenDay) {
        leadingUnrecognized.push(`Line ${lineNo}: ${line}`);
      } else if (state.current) {
        flushSectionBuffer(sectionBuf, state.current);
        sectionBuf = [];
        state.current.activeSection = "unrecognized";
        state.current.activeUnrecognizedHeading = normalizeHeading(line);
      } else {
        trailingUnrecognized.push(`Line ${lineNo}: ${line}`);
      }
      continue;
    }

    if (line.startsWith("## ")) {
      const day = parseDayHeading(line);
      if (day) {
        startDevotion(day.dayNumber, day.title || `Day ${day.dayNumber}`, lineNo);
        continue;
      }
      const h = normalizeHeading(line);
      const mapped = SECTION_ALIASES[h];
      if (state.current && mapped) {
        flushSectionBuffer(sectionBuf, state.current);
        sectionBuf = [];
        state.current.activeSection = mapped;
        state.current.activeUnrecognizedHeading = null;
        continue;
      }
      if (state.current) {
        flushSectionBuffer(sectionBuf, state.current);
        sectionBuf = [];
        state.current.activeSection = "unrecognized";
        state.current.activeUnrecognizedHeading = h || line;
        warnings.push(`Unrecognized section heading at line ${lineNo}: ${line}`);
        continue;
      }
      if (!seenDay) {
        leadingUnrecognized.push(`Line ${lineNo}: ${line}`);
      } else {
        trailingUnrecognized.push(`Line ${lineNo}: ${line}`);
      }
      continue;
    }

    if (line.startsWith("### ")) {
      const h = normalizeHeading(line);
      const mapped = SECTION_ALIASES[h];
      if (state.current && mapped) {
        flushSectionBuffer(sectionBuf, state.current);
        sectionBuf = [];
        state.current.activeSection = mapped;
        state.current.activeUnrecognizedHeading = null;
        continue;
      }
      if (state.current) {
        flushSectionBuffer(sectionBuf, state.current);
        sectionBuf = [];
        state.current.activeSection = "unrecognized";
        state.current.activeUnrecognizedHeading = h || line;
        warnings.push(`Unrecognized section heading at line ${lineNo}: ${line}`);
        continue;
      }
      if (!seenDay && partHint) {
        partIntroLines.push(line);
      } else if (!seenDay) {
        leadingUnrecognized.push(`Line ${lineNo}: ${line}`);
      }
      continue;
    }

    // Body lines
    if (!seenDay) {
      if (partHint) partIntroLines.push(line);
      else if (line.trim()) leadingUnrecognized.push(`Line ${lineNo}: ${line}`);
      continue;
    }

    if (state.current) {
      if (!state.current.activeSection) {
        if (line.trim()) {
          state.current.unrecognizedSections.push({
            heading: "(preamble)",
            body: line,
          });
          warnings.push(
            `Day ${state.current.dayNumber}: content before first section heading (line ${lineNo}).`,
          );
        }
      } else {
        sectionBuf.push(line);
      }
    }
  }

  closeCurrent();

  if (partHint) {
    partHint.introduction = sanitizeOneStoryPlainField(partIntroLines.join("\n").trim());
  }

  // Duplicate days within file
  const seen = new Set<number>();
  for (const d of finished) {
    if (seen.has(d.dayNumber)) {
      warnings.push(`Duplicate Day ${d.dayNumber} in import file.`);
    }
    seen.add(d.dayNumber);
  }

  return {
    partHint,
    leadingUnrecognized,
    devotions: finished,
    trailingUnrecognized,
    warnings,
  };
}

export function devotionToMarkdown(d: {
  dayNumber: number;
  title: string;
  lyrics: string;
  thought: string;
  scripture: OneStoryScripturePassage[];
  reflection: string;
  response: string;
  prayer: string;
}): string {
  const scriptureBlock = d.scripture
    .map((p) => {
      const tr = p.translation ? ` (${p.translation})` : "";
      return `**${p.reference}**${tr}\n${p.text.trim()}`;
    })
    .join("\n\n");

  return [
    `## Day ${String(d.dayNumber).padStart(3, "0")}: ${d.title}`,
    "",
    "### Lyrics",
    "",
    d.lyrics.trim(),
    "",
    "### Thought",
    "",
    d.thought.trim(),
    "",
    "### Scripture",
    "",
    scriptureBlock,
    "",
    "### Reflection",
    "",
    d.reflection.trim(),
    "",
    "### Response",
    "",
    d.response.trim(),
    "",
    "### Prayer",
    "",
    d.prayer.trim(),
    "",
  ].join("\n");
}

export function partExportMarkdown(
  part: { partNumber: number; title: string; introduction: string },
  devotions: Parameters<typeof devotionToMarkdown>[0][],
): string {
  const header = [
    `# Part ${part.partNumber}: ${part.title}`,
    "",
    part.introduction.trim(),
    "",
  ].join("\n");
  return header + devotions.map(devotionToMarkdown).join("\n");
}

export function suggestedSlugForParsed(d: ParsedImportDevotion): string {
  return defaultDevotionSlug(d.dayNumber, d.title);
}
