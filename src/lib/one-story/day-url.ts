/** Zero-padded day segment for canonical public URLs, e.g. 001. */
export function formatDayNumber(dayNumber: number): string {
  if (!Number.isInteger(dayNumber) || dayNumber < 1) {
    throw new Error("Day number must be a positive integer.");
  }
  if (dayNumber < 1000) return String(dayNumber).padStart(3, "0");
  return String(dayNumber);
}

/** Parse /one-story/day/001 → 1. Rejects non-numeric / empty. */
export function parseDayNumberParam(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  const n = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(n) || n < 1) return null;
  return n;
}

/** True when the URL segment is already the canonical zero-padded form. */
export function isCanonicalDayParam(raw: string, dayNumber: number): boolean {
  return raw.trim() === formatDayNumber(dayNumber);
}

export function oneStoryDayPath(dayNumber: number): string {
  return `/one-story/day/${formatDayNumber(dayNumber)}`;
}

export function oneStoryPartPath(slug: string): string {
  return `/one-story/parts/${slug}`;
}

export function absoluteOneStoryDayUrl(dayNumber: number, siteUrl: string): string {
  const base = siteUrl.replace(/\/$/, "");
  return `${base}${oneStoryDayPath(dayNumber)}`;
}
