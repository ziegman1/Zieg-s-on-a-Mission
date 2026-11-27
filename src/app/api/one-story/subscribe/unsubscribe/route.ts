import { NextResponse } from "next/server";
import { z } from "zod";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { isOneStorySubscriptionsEnabled } from "@/lib/one-story/subscriptions/config";
import {
  getSubscriptionView,
  resolveManageToken,
  unsubscribeSubscription,
} from "@/lib/one-story/subscriptions/service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  token: z.string().min(16).max(256),
});

/**
 * One-click unsubscribe POST (List-Unsubscribe-Post compatible shape).
 * GET landing pages must not silently unsubscribe (scanner-safe UX with confirm).
 */
export async function POST(req: Request) {
  if (!isOneStorySubscriptionsEnabled()) {
    return NextResponse.json(
      { error: "Subscriptions are not available." },
      { status: 503, headers: NO_STORE },
    );
  }

  // RFC 8058 one-click may post form body List-Unsubscribe=One-Click without JSON.
  const contentType = req.headers.get("content-type") ?? "";
  let token = "";
  if (contentType.includes("application/json")) {
    if (!isTrustedReaderAuthRequest(req)) {
      // Still allow RFC one-click from mail clients without Origin — handled below.
    }
    try {
      const json = (await req.json()) as { token?: string };
      token = json.token?.trim() ?? "";
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
    }
  } else {
    const form = await req.formData().catch(() => null);
    token = String(form?.get("token") ?? form?.get("Token") ?? "").trim();
    // RFC 8058 marker (optional companion field)
    void form?.get("List-Unsubscribe");
  }

  const parsed = bodySchema.safeParse({ token });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const resolved = await resolveManageToken({
    token: parsed.data.token,
    purpose: ["UNSUBSCRIBE", "MANAGE"],
    consume: false,
  });
  if (!resolved) {
    return NextResponse.json(
      { error: "This unsubscribe link is invalid or has expired." },
      { status: 400, headers: NO_STORE },
    );
  }

  const result = await unsubscribeSubscription({
    subscriptionId: resolved.subscriptionId,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: NO_STORE },
    );
  }

  const subscription = await getSubscriptionView({
    subscriptionId: resolved.subscriptionId,
  });
  return NextResponse.json({ ok: true, subscription }, { headers: NO_STORE });
}
