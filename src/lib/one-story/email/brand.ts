/**
 * ONE STORY email design system — brand tokens and fallback typography.
 * Web fonts (Cinzel, Cormorant Garamond, Source Serif 4, Inter) are preferred
 * on the website but must not be required for email readability.
 */

export const OS_EMAIL_COLORS = {
  eternity: "#141B22",
  parchment: "#F4F0E8",
  ancientGold: "#B69A60",
  earth: "#763B35",
  graphite: "#343638",
  /**
   * Secondary text on parchment — darkened for contrast (~4.5:1+ on #F4F0E8).
   * Prefer parchmentMuted on eternity/dark chrome.
   */
  ash: "#5A6168",
  /** Secondary text on eternity / dark chrome. */
  parchmentMuted: "rgba(244, 240, 232, 0.78)",
  /** Slightly softened body text on parchment for long reading. */
  bodyInk: "#2A2E32",
  /** Thought emphasis on parchment. */
  thoughtInk: "#1A2026",
  /** Divider / muted gold on parchment. */
  goldMuted: "rgba(182,154,96,0.45)",
  /** Soft parchment inset on eternity chrome. */
  parchmentSoft: "#EBE6DC",
} as const;

/** Confirmed-subscriber footer explanation (devotion + welcome with manage links). */
export const OS_EMAIL_CONFIRMED_SUBSCRIBER_REASON =
  "You are receiving this email because you subscribed to ONE STORY. Your subscription is free, and you may pause or unsubscribe at any time.";

/**
 * Fallback stacks approximating preferred web fonts without requiring them.
 * Cinzel → classical display serif; Cormorant → elegant display serif;
 * Source Serif 4 → readable text serif; Inter → system sans.
 */
export const OS_EMAIL_FONTS = {
  display:
    "Palatino Linotype, Palatino, 'Book Antiqua', 'Times New Roman', Times, Georgia, serif",
  title:
    "Georgia, 'Times New Roman', Times, 'Palatino Linotype', Palatino, serif",
  body: "Georgia, 'Times New Roman', Times, serif",
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
} as const;

export const OS_EMAIL_LAYOUT = {
  maxWidthPx: 620,
  gmailClipWarnBytes: 102 * 1024,
} as const;

export const OS_EMAIL_TAGLINE = "One story. One day at a time.";
export const OS_EMAIL_KICKER = "A JOURNEY THROUGH SCRIPTURE";

/** Preview / fictional credentials — never functional against production. */
export const OS_EMAIL_PREVIEW_FICTIONAL = {
  firstName: "Jordan",
  email: "preview.reader@example.local",
  manageUrl: "https://onestoryjourney.com/subscribe/manage?token=preview-nonfunctional",
  unsubscribeUrl: "https://onestoryjourney.com/unsubscribe?token=preview-nonfunctional",
} as const;

export { formatPartHeading, toRomanNumeral } from "@/lib/one-story/roman";
