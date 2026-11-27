import { ONE_STORY_SUPPORT_EMAIL } from "@/lib/one-story/privacy/consent-copy";

/**
 * Reply-To for all automated ONE STORY messages.
 * Defaults to the owner-approved monitored mailbox; override with ONE_STORY_EMAIL_REPLY_TO if needed.
 */
export function getOneStoryEmailReplyTo(): string {
  const configured = (process.env.ONE_STORY_EMAIL_REPLY_TO ?? "").trim();
  return configured || ONE_STORY_SUPPORT_EMAIL;
}
