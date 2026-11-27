import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { confirmOneStorySubscription } from "@/lib/one-story/subscriptions/service";
import { getOneStorySubscriptionEmailMockOutbox } from "@/lib/one-story/subscriptions/email";
import {
  mockGetByEmail,
  seedSubscriptionPreviewScenario,
} from "@/lib/one-story/subscriptions/mock-store";
import { hashReaderAuthToken } from "@/lib/one-story/reader-auth/tokens";
import { mockGetConfirm, mockStoreConfirm } from "@/lib/one-story/subscriptions/mock-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  token: z.string().min(8).max(256),
  scenario: z.string().optional(),
});

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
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

  if (parsed.data.scenario === "expired") {
    seedSubscriptionPreviewScenario("expired");
    return NextResponse.json(
      { error: "This confirmation link is invalid or has expired.", simulated: true },
      { status: 400, headers: NO_STORE },
    );
  }

  // Ensure a confirm challenge exists for preview tokens from the mock outbox or synthetic token.
  const tokenHash = hashReaderAuthToken(parsed.data.token);
  if (!mockGetConfirm(tokenHash)) {
    seedSubscriptionPreviewScenario("pending");
    const sub = mockGetByEmail("subscriber.preview@example.local");
    if (sub) {
      mockStoreConfirm(tokenHash, {
        subscriptionId: sub.id,
        expiresAt: new Date(Date.now() + 3600_000),
      });
    }
  }

  // Prefer latest mock outbox token if the posted token is a preview placeholder.
  const outbox = getOneStorySubscriptionEmailMockOutbox();
  const latest = outbox[outbox.length - 1];
  const tokenToUse = latest
    ? new URL(latest.confirmUrl).searchParams.get("token") ?? parsed.data.token
    : parsed.data.token;

  const result = await confirmOneStorySubscription({
    token: tokenToUse,
    forceMock: true,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, simulated: true },
      { status: result.status, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: true, subscription: result.subscription, simulated: true },
    { headers: NO_STORE },
  );
}
