import { ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION } from "./scripture-attribution";
import type { OneStoryScripturePassage } from "./types";

export function normalizeScripturePassages(raw: unknown): OneStoryScripturePassage[] {
  if (!Array.isArray(raw)) return [];
  const out: OneStoryScripturePassage[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const reference = typeof row.reference === "string" ? row.reference.trim() : "";
    const text = typeof row.text === "string" ? row.text : "";
    if (!reference && !text.trim()) continue;
    const translation =
      typeof row.translation === "string" && row.translation.trim()
        ? row.translation.trim().slice(0, 40)
        : ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION;
    const order =
      typeof row.order === "number" && Number.isInteger(row.order) ? row.order : i + 1;
    out.push({
      reference: reference.slice(0, 200) || `Passage ${order}`,
      text,
      translation,
      order,
    });
  }
  return out.sort((a, b) => a.order - b.order).map((p, idx) => ({ ...p, order: idx + 1 }));
}

export function scriptureHasContent(passages: OneStoryScripturePassage[]): boolean {
  return passages.some((p) => p.reference.trim() && p.text.trim());
}
