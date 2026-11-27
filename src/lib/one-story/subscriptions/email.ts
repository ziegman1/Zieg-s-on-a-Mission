import "server-only";

import { Resend } from "resend";
import { getOutboundEmailBlockReason } from "@/lib/runtime-guards";
import { getOneStoryEmailReplyTo } from "@/lib/one-story/email/reply-to";
import { ONE_STORY_SUBSCRIPTION_FROM_FALLBACK } from "@/lib/one-story/subscriptions/config";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";
import { renderTransactionalEmail } from "@/lib/one-story/email/transactional";

export type OneStorySubscriptionEmailPayload = {
  to: string;
  firstName?: string | null;
  confirmUrl: string;
  expiresHours: number;
};

const mockOutbox: OneStorySubscriptionEmailPayload[] = [];

export function getOneStorySubscriptionEmailMockOutbox(): readonly OneStorySubscriptionEmailPayload[] {
  return mockOutbox;
}

export function clearOneStorySubscriptionEmailMockOutbox(): void {
  mockOutbox.length = 0;
}

function shouldMock(): boolean {
  const mode = (process.env.ONE_STORY_EMAIL_DELIVERY_MODE ?? "").trim().toLowerCase();
  if (mode === "mock" || mode === "test") return true;
  if (process.env.NODE_ENV === "test") return true;
  if (!(process.env.ONE_STORY_RESEND_API_KEY ?? "").trim()) return true;
  if (getOutboundEmailBlockReason()) return true;
  return false;
}

function renderConfirm(input: OneStorySubscriptionEmailPayload) {
  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  return renderTransactionalEmail({
    kind: "subscription_confirm",
    siteUrl: origin,
    firstName: input.firstName,
    actionUrl: input.confirmUrl,
    expiresLabel: `${input.expiresHours} hours`,
  });
}

/**
 * Dedicated ONE STORY subscription mailer.
 * From: ONE STORY <journey@…> via ONE_STORY_EMAIL_FROM.
 * Never falls back to ZOAM Resend credentials.
 */
export async function sendOneStorySubscriptionConfirmEmail(
  input: OneStorySubscriptionEmailPayload,
): Promise<{ ok: true; mocked: boolean } | { ok: false; error: string }> {
  const from =
    (process.env.ONE_STORY_EMAIL_FROM ?? "").trim() ||
    (shouldMock() ? ONE_STORY_SUBSCRIPTION_FROM_FALLBACK : "");
  const replyTo = getOneStoryEmailReplyTo();
  const rendered = renderConfirm(input);

  if (!from && !shouldMock()) {
    return { ok: false, error: "ONE_STORY_EMAIL_FROM is not configured." };
  }

  if (shouldMock()) {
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
      replyTo,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers: {
        "Referrer-Policy": "no-referrer",
      },
    });
    if (error) {
      console.error("[one-story-subscription-email] Resend API error");
      return { ok: false, error: "Email delivery failed." };
    }
    return { ok: true, mocked: false };
  } catch {
    console.error("[one-story-subscription-email] send failed");
    return { ok: false, error: "Email delivery failed." };
  }
}

/** Shared renderer for admin preview — same template as production sends. */
export function previewOneStorySubscriptionConfirmEmail(
  input: OneStorySubscriptionEmailPayload,
) {
  return renderConfirm(input);
}
