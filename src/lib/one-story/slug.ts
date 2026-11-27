import { formatDayNumber } from "./day-url";

export function slugifyOneStoryTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "untitled";
}

export function defaultDevotionSlug(dayNumber: number, title: string): string {
  return `day-${formatDayNumber(dayNumber)}-${slugifyOneStoryTitle(title)}`.slice(0, 120);
}

export function defaultPartSlug(partNumber: number, title: string): string {
  return `part-${partNumber}-${slugifyOneStoryTitle(title)}`.slice(0, 120);
}

export function isValidOneStorySlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 1 && slug.length <= 120;
}
