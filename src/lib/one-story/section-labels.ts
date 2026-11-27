/** Editorial section labels for the public reading experience. */
export const ONE_STORY_SECTION_LABELS: Record<string, string> = {
  lyrics: "THE LYRICS",
  thought: "THE THOUGHT",
  scripture: "THE SCRIPTURE",
  reflection: "THE REFLECTION",
  response: "THE RESPONSE",
  "my-response": "MY RESPONSE",
  prayer: "THE PRAYER",
};

/** Canonical display order for devotion sections (MY RESPONSE is preview/journal only). */
export const ONE_STORY_SECTION_ORDER = [
  "lyrics",
  "thought",
  "scripture",
  "reflection",
  "response",
  "my-response",
  "prayer",
] as const;

export function oneStorySectionLabel(key: string, fallback: string): string {
  return ONE_STORY_SECTION_LABELS[key] ?? fallback;
}
