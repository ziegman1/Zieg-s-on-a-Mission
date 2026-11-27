import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import {
  createSubscriptionManageToken,
  getSubscriptionView,
  resolveManageToken,
  unsubscribeSubscription,
} from "@/lib/one-story/subscriptions/service";
import { seedSubscriptionPreviewScenario } from "@/lib/one-story/subscriptions/mock-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  token: z.string().min(8).max(256),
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

  let token = parsed.data.token;
  let resolved = await resolveManageToken({
    token,
    purpose: ["UNSUBSCRIBE", "MANAGE"],
    forceMock: true,
  });
  if (!resolved) {
    const id = seedSubscriptionPreviewScenario("active");
    const issued = await createSubscriptionManageToken({
      subscriptionId: id,
      purpose: "UNSUBSCRIBE",
      forceMock: true,
    });
    token = issued?.rawToken ?? token;
    resolved = await resolveManageToken({
      token,
      purpose: ["UNSUBSCRIBE", "MANAGE"],
      forceMock: true,
    });
  }
  if (!resolved) {
    return NextResponse.json(
      { error: "This unsubscribe link is invalid or has expired.", simulated: true },
      { status: 400, headers: NO_STORE },
    );
  }

  await unsubscribeSubscription({
    subscriptionId: resolved.subscriptionId,
    forceMock: true,
  });
  const subscription = await getSubscriptionView({
    subscriptionId: resolved.subscriptionId,
    forceMock: true,
  });
  return NextResponse.json({ ok: true, subscription, simulated: true }, { headers: NO_STORE });
}
