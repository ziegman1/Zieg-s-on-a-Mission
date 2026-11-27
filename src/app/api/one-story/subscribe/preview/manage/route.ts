import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { ONE_STORY_FIRST_NAME_MAX } from "@/lib/one-story/subscriptions/config";
import {
  createSubscriptionManageToken,
  getSubscriptionView,
  pauseSubscription,
  resolveManageToken,
  resumeSubscription,
  unsubscribeSubscription,
  updateSubscriptionFirstName,
} from "@/lib/one-story/subscriptions/service";
import {
  mockGetSubscription,
  seedSubscriptionPreviewScenario,
} from "@/lib/one-story/subscriptions/mock-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pause"), token: z.string().min(8).max(256) }),
  z.object({ action: z.literal("resume"), token: z.string().min(8).max(256) }),
  z.object({ action: z.literal("unsubscribe"), token: z.string().min(8).max(256) }),
  z.object({
    action: z.literal("update_name"),
    token: z.string().min(8).max(256),
    firstName: z.string().max(ONE_STORY_FIRST_NAME_MAX).nullable(),
  }),
]);

async function ensurePreviewToken(token: string, scenario: string): Promise<string> {
  const resolved = await resolveManageToken({
    token,
    purpose: ["MANAGE", "UNSUBSCRIBE", "REACTIVATE"],
    forceMock: true,
  });
  if (resolved) return token;
  const id = seedSubscriptionPreviewScenario(scenario);
  const issued = await createSubscriptionManageToken({
    subscriptionId: id,
    purpose: "MANAGE",
    forceMock: true,
  });
  return issued?.rawToken ?? token;
}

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
  const parsed = actionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const token = await ensurePreviewToken(parsed.data.token, "active");
  const resolved = await resolveManageToken({
    token,
    purpose: ["MANAGE", "UNSUBSCRIBE", "REACTIVATE"],
    forceMock: true,
  });
  if (!resolved) {
    return NextResponse.json(
      { error: "This management link is invalid or has expired.", simulated: true },
      { status: 400, headers: NO_STORE },
    );
  }

  if (parsed.data.action === "pause") {
    await pauseSubscription({ subscriptionId: resolved.subscriptionId, forceMock: true });
  } else if (parsed.data.action === "resume") {
    await resumeSubscription({ subscriptionId: resolved.subscriptionId, forceMock: true });
  } else if (parsed.data.action === "unsubscribe") {
    await unsubscribeSubscription({
      subscriptionId: resolved.subscriptionId,
      forceMock: true,
    });
  } else {
    await updateSubscriptionFirstName({
      subscriptionId: resolved.subscriptionId,
      firstName: parsed.data.firstName,
      forceMock: true,
    });
  }

  const subscription = await getSubscriptionView({
    subscriptionId: resolved.subscriptionId,
    forceMock: true,
  });
  void mockGetSubscription(resolved.subscriptionId);
  return NextResponse.json({ ok: true, subscription, simulated: true }, { headers: NO_STORE });
}
