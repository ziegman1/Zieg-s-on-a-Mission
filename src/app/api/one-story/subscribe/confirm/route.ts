import { NextResponse } from "next/server";
import { z } from "zod";
import { getTrustedClientIp } from "@/lib/one-story/reader-auth/client-ip";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { isOneStorySubscriptionsEnabled } from "@/lib/one-story/subscriptions/config";
import { confirmOneStorySubscription } from "@/lib/one-story/subscriptions/service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  token: z.string().min(16).max(256),
});

/** Explicit POST confirmation — GET must never activate a subscription. */
export async function POST(req: Request) {
  if (!isOneStorySubscriptionsEnabled()) {
    return NextResponse.json(
      { error: "Subscriptions are not available." },
      { status: 503, headers: NO_STORE },
    );
  }
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: NO_STORE },
    );
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const result = await confirmOneStorySubscription({
    token: parsed.data.token,
    requestIp: getTrustedClientIp(req),
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: true, subscription: result.subscription },
    { headers: NO_STORE },
  );
}
