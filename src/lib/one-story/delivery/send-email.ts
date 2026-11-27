import "server-only";

import { Resend } from "resend";
import { getOutboundEmailBlockReason } from "@/lib/runtime-guards";
import {
  shouldMockDevotionEmail,
} from "@/lib/one-story/delivery/config";
import {
  renderDevotionEmail,
  type DevotionEmailContent,
} from "@/lib/one-story/delivery/renderer";
import { getOneStoryEmailReplyTo } from "@/lib/one-story/email/reply-to";
import { ONE_STORY_SUBSCRIPTION_FROM_FALLBACK } from "@/lib/one-story/subscriptions/config";

export type DevotionSendFailureCategory =
  | "rate_limited"
  | "provider_temporary"
  | "network_timeout"
  | "invalid_credentials"
  | "invalid_address"
  | "unknown";

export type DevotionSendResult =
  | { ok: true; mocked: boolean; providerMessageId: string }
  | {
      ok: false;
      category: DevotionSendFailureCategory;
      detail: string;
      ambiguous?: boolean;
    };

/** Failure categories that preview/simulation may inject. */
export type DevotionSimulatedFailure =
  | "rate_limited"
  | "provider_temporary"
  | "network_timeout"
  | "invalid_address";

type MockDevotionOutboxItem = {
  to: string;
  subject: string;
  idempotencyKey: string;
  dayNumber: number;
};

const mockOutbox: MockDevotionOutboxItem[] = [];

export function getOneStoryDevotionEmailMockOutbox(): readonly MockDevotionOutboxItem[] {
  return mockOutbox;
}

export function clearOneStoryDevotionEmailMockOutbox(): void {
  mockOutbox.length = 0;
}

/**
 * Send a devotion email via dedicated ONE STORY Resend credentials.
 * Never falls back to ZOAM Resend. Local/dev always mocks unless explicitly configured.
 */
export async function sendOneStoryDevotionEmail(input: {
  to: string;
  content: DevotionEmailContent;
  idempotencyKey: string;
  /** Simulate provider outcomes in mock mode. */
  simulateFailure?: DevotionSimulatedFailure;
}): Promise<DevotionSendResult> {
  const rendered = renderDevotionEmail(input.content);
  const from =
    (process.env.ONE_STORY_EMAIL_FROM ?? "").trim() ||
    (shouldMockDevotionEmail() ? ONE_STORY_SUBSCRIPTION_FROM_FALLBACK : "");
  const replyTo = getOneStoryEmailReplyTo();

  if (shouldMockDevotionEmail() || getOutboundEmailBlockReason()) {
    if (input.simulateFailure === "rate_limited") {
      return { ok: false, category: "rate_limited", detail: "simulated rate limit" };
    }
    if (input.simulateFailure === "provider_temporary") {
      return { ok: false, category: "provider_temporary", detail: "simulated temporary error" };
    }
    if (input.simulateFailure === "network_timeout") {
      return {
        ok: false,
        category: "network_timeout",
        detail: "simulated timeout",
        ambiguous: true,
      };
    }
    if (input.simulateFailure === "invalid_address") {
      return { ok: false, category: "invalid_address", detail: "simulated invalid address" };
    }
    mockOutbox.push({
      to: input.to,
      subject: rendered.subject,
      idempotencyKey: input.idempotencyKey,
      dayNumber: input.content.dayNumber,
    });
    return {
      ok: true,
      mocked: true,
      providerMessageId: `mock_${input.idempotencyKey.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 48)}`,
    };
  }

  if (!from) {
    return {
      ok: false,
      category: "invalid_credentials",
      detail: "ONE_STORY_EMAIL_FROM is not configured.",
    };
  }
  const key = (process.env.ONE_STORY_RESEND_API_KEY ?? "").trim();
  if (!key) {
    return {
      ok: false,
      category: "invalid_credentials",
      detail: "ONE_STORY_RESEND_API_KEY is not configured.",
    };
  }

  try {
    // Open/click tracking is a Resend *domain* setting. Keep it disabled on the
    // ONE STORY sending domain only — see docs/one-story-privacy-analytics-audit.md.
    const resend = new Resend(key);
    const { data, error } = await resend.emails.send({
      from,
      to: input.to,
      replyTo,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers: {
        "Idempotency-Key": input.idempotencyKey,
        "List-Unsubscribe": `<${input.content.unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        "Referrer-Policy": "no-referrer",
      },
    });

    if (error) {
      const msg = error.message?.toLowerCase() ?? "";
      if (msg.includes("rate") || msg.includes("429")) {
        return { ok: false, category: "rate_limited", detail: "provider rate limited" };
      }
      if (msg.includes("invalid") && msg.includes("email")) {
        return { ok: false, category: "invalid_address", detail: "invalid recipient" };
      }
      return { ok: false, category: "provider_temporary", detail: "provider error" };
    }

    const messageId = data?.id;
    if (!messageId) {
      return {
        ok: false,
        category: "unknown",
        detail: "missing provider message id",
        ambiguous: true,
      };
    }
    return { ok: true, mocked: false, providerMessageId: messageId };
  } catch (e) {
    const message = e instanceof Error ? e.message : "send failed";
    if (/timeout|ETIMEDOUT|ECONNRESET/i.test(message)) {
      return {
        ok: false,
        category: "network_timeout",
        detail: "network timeout",
        ambiguous: true,
      };
    }
    return { ok: false, category: "unknown", detail: "send failed" };
  }
}
