/**
 * Production devotion email renderer entrypoint.
 * Phase 5C editorial design lives in `@/lib/one-story/email/devotion-email`.
 * Preview and delivery share this same module — do not fork templates.
 */
export {
  buildDevotionEmailSubject,
  getConfiguredMailingAddress,
  renderDevotionEmail,
  type DevotionEmailContent,
  type DevotionEmailMultimedia,
  type RenderedDevotionEmail,
} from "@/lib/one-story/email/devotion-email";
