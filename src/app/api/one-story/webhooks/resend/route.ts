import {
  getOneStoryResendWebhookSecret,
  processOneStoryResendWebhook,
  verifyResendWebhookSignature,
} from "@/lib/one-story/delivery/webhook";
import { shouldMockDevotionEmail } from "@/lib/one-story/delivery/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Dedicated ONE STORY Resend webhook endpoint.
 * Do not register or activate a live webhook in Resend during Phase 5B.
 *
 * Verifies Svix signatures on the raw body; rejects invalid signatures;
 * dedupes by provider event id; never processes ZOAM/other app events via this secret.
 */
export async function POST(req: Request) {
  const secret = getOneStoryResendWebhookSecret();
  const rawBody = await req.text();

  // In local mock mode without a secret, accept only when explicitly mocking.
  if (!secret) {
    if (!(shouldMockDevotionEmail() && process.env.NODE_ENV !== "production")) {
      return Response.json({ error: "Webhook not configured." }, { status: 503 });
    }
  } else {
    const ok = verifyResendWebhookSignature({
      rawBody,
      svixId: req.headers.get("svix-id"),
      svixTimestamp: req.headers.get("svix-timestamp"),
      svixSignature: req.headers.get("svix-signature"),
      secret,
    });
    if (!ok) {
      return Response.json({ error: "Invalid signature." }, { status: 401 });
    }
  }

  let payload: {
    type?: string;
    data?: { email_id?: string; message_id?: string };
    created_at?: string;
  };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventType = payload.type ?? "unknown";
  const providerMessageId =
    payload.data?.email_id ?? payload.data?.message_id ?? null;
  const eventId =
    req.headers.get("svix-id") ??
    `${eventType}:${providerMessageId ?? "none"}:${payload.created_at ?? rawBody.slice(0, 32)}`;

  const result = await processOneStoryResendWebhook({
    eventId,
    eventType,
    providerMessageId,
    forceMock: !secret,
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return Response.json({ ok: true, duplicate: result.duplicate ?? false, action: result.action });
}
