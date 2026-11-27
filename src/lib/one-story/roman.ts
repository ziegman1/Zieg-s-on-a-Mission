/**
 * Convert a positive integer to uppercase Roman numerals for PART labels.
 * Supports 1–3999; falls back to decimal string for out-of-range values.
 */
export function toRomanNumeral(n: number): string {
  if (!Number.isFinite(n) || n < 1 || n >= 4000 || !Number.isInteger(n)) {
    return String(n);
  }
  const map: Array<[number, string]> = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let remaining = n;
  let out = "";
  for (const [value, glyph] of map) {
    while (remaining >= value) {
      out += glyph;
      remaining -= value;
    }
  }
  return out;
}

/** Display label: PART I */
export function formatPartHeading(partNumber: number | null | undefined): string | null {
  if (partNumber == null || !Number.isFinite(partNumber)) return null;
  return `PART ${toRomanNumeral(Math.trunc(partNumber))}`;
}

/** Compact label: Part I */
export function formatPartRomanLabel(partNumber: number): string {
  return `Part ${toRomanNumeral(Math.trunc(partNumber))}`;
}
