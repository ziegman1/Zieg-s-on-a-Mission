import "server-only";

import { Resend } from "resend";
import { getOutboundEmailBlockReason } from "@/lib/runtime-guards";
import { getOneStoryEmailReplyTo } from "@/lib/one-story/email/reply-to";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";
import { renderTransactionalEmail } from "@/lib/one-story/email/transactional";

export type OneStoryAuthEmailPayload = {
  to: string;
  verifyUrl: string;
  expiresMinutes: number;
};

/** In-memory mock outbox for local tests (never logs token URLs at info level). */
const mockOutbox: OneStoryAuthEmailPayload[] = [];

export function getOneStoryAuthEmailMockOutbox(): readonly OneStoryAuthEmailPayload[] {
  return mockOutbox;
}

export function clearOneStoryAuthEmailMockOutbox(): void {
  mockOutbox.length = 0;
}

function shouldMockOneStoryAuthEmail(): boolean {
  const mode = (process.env.ONE_STORY_EMAIL_DELIVERY_MODE ?? "").trim().toLowerCase();
  if (mode === "mock" || mode === "test") return true;
  if (process.env.NODE_ENV === "test") return true;
  // Never fall back to ZOAM Resend — if dedicated key missing, mock/block rather than misuse ZOAM.
  if (!(process.env.ONE_STORY_RESEND_API_KEY ?? "").trim()) return true;
  if (getOutboundEmailBlockReason()) return true;
  return false;
}

function renderMagicLink(input: OneStoryAuthEmailPayload) {
  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  // Email-change notices reuse this sender with a non-login URL — keep security tone.
  if (input.verifyUrl.startsWith("notice://")) {
    return renderTransactionalEmail({
      kind: "email_change_notice",
      siteUrl: origin,
      detail: "If this was unexpected, use the publication website for support.",
    });
  }
  return renderTransactionalEmail({
    kind: "reader_magic_link",
    siteUrl: origin,
    actionUrl: input.verifyUrl,
    expiresLabel: `${input.expiresMinutes} minutes`,
  });
}

/**
 * Dedicated ONE STORY auth mailer. Never uses ZOAM RESEND_API_KEY.
 * From identity remains ONE_STORY_AUTH_FROM (distinct from journey subscription From).
 */
export async function sendOneStoryReaderMagicLinkEmail(
  input: OneStoryAuthEmailPayload,
): Promise<{ ok: true; mocked: boolean } | { ok: false; error: string }> {
  const from = (process.env.ONE_STORY_AUTH_FROM ?? "").trim();
  const rendered = renderMagicLink(input);

  if (!from && !shouldMockOneStoryAuthEmail()) {
    return { ok: false, error: "ONE_STORY_AUTH_FROM is not configured." };
  }

  if (shouldMockOneStoryAuthEmail()) {
    mockOutbox.push(input);
    return { ok: true, mocked: true };
  }

  const key = (process.env.ONE_STORY_RESEND_API_KEY ?? "").trim();
  if (!key) {
    return { ok: false, error: "ONE_STORY_RESEND_API_KEY is not configured." };
  }

  try {
    // ONE STORY Resend domain: open/click tracking must remain off (domain-level).
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from,
      to: input.to,
      replyTo: getOneStoryEmailReplyTo(),
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers: {
        // Reduce leakage of the magic-link URL via Referer when the button is opened.
        "Referrer-Policy": "no-referrer",
      },
    });
    if (error) {
      console.error("[one-story-auth-email] Resend API error");
      return { ok: false, error: "Email delivery failed." };
    }
    return { ok: true, mocked: false };
  } catch {
    console.error("[one-story-auth-email] send failed");
    return { ok: false, error: "Email delivery failed." };
  }
}

/** Shared renderer for admin preview — same template as production sends. */
export function previewOneStoryReaderAuthEmail(input: OneStoryAuthEmailPayload) {
  return renderMagicLink(input);
}
