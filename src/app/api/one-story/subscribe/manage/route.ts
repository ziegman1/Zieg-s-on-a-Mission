import { NextResponse } from "next/server";
import { z } from "zod";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import {
  isOneStorySubscriptionsEnabled,
  ONE_STORY_FIRST_NAME_MAX,
} from "@/lib/one-story/subscriptions/config";
import {
  getSubscriptionView,
  pauseSubscription,
  resolveManageToken,
  resumeSubscription,
  unsubscribeSubscription,
  updateSubscriptionFirstName,
} from "@/lib/one-story/subscriptions/service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const getSchema = z.object({
  token: z.string().min(16).max(256),
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("pause"),
    token: z.string().min(16).max(256),
  }),
  z.object({
    action: z.literal("resume"),
    token: z.string().min(16).max(256),
  }),
  z.object({
    action: z.literal("unsubscribe"),
    token: z.string().min(16).max(256),
  }),
  z.object({
    action: z.literal("update_name"),
    token: z.string().min(16).max(256),
    firstName: z.string().max(ONE_STORY_FIRST_NAME_MAX).nullable(),
  }),
]);

export async function GET(req: Request) {
  if (!isOneStorySubscriptionsEnabled()) {
    return NextResponse.json(
      { error: "Subscriptions are not available." },
      { status: 503, headers: NO_STORE },
    );
  }
  const token = new URL(req.url).searchParams.get("token")?.trim() ?? "";
  const parsed = getSchema.safeParse({ token });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const resolved = await resolveManageToken({
    token: parsed.data.token,
    purpose: ["MANAGE", "UNSUBSCRIBE", "REACTIVATE"],
  });
  if (!resolved) {
    return NextResponse.json(
      { error: "This management link is invalid or has expired." },
      { status: 400, headers: NO_STORE },
    );
  }
  const subscription = await getSubscriptionView({
    subscriptionId: resolved.subscriptionId,
  });
  if (!subscription) {
    return NextResponse.json({ error: "Not found." }, { status: 404, headers: NO_STORE });
  }
  return NextResponse.json({ subscription }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: NO_STORE },
    );
  }
  if (!isOneStorySubscriptionsEnabled()) {
    return NextResponse.json(
      { error: "Subscriptions are not available." },
      { status: 503, headers: NO_STORE },
    );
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

  const purposes =
    parsed.data.action === "unsubscribe"
      ? ["MANAGE", "UNSUBSCRIBE"]
      : ["MANAGE", "REACTIVATE"];
  const resolved = await resolveManageToken({
    token: parsed.data.token,
    purpose: purposes,
  });
  if (!resolved) {
    return NextResponse.json(
      { error: "This management link is invalid or has expired." },
      { status: 400, headers: NO_STORE },
    );
  }

  if (parsed.data.action === "pause") {
    const result = await pauseSubscription({ subscriptionId: resolved.subscriptionId });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
  } else if (parsed.data.action === "resume") {
    const result = await resumeSubscription({ subscriptionId: resolved.subscriptionId });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
  } else if (parsed.data.action === "unsubscribe") {
    const result = await unsubscribeSubscription({
      subscriptionId: resolved.subscriptionId,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
  } else {
    const result = await updateSubscriptionFirstName({
      subscriptionId: resolved.subscriptionId,
      firstName: parsed.data.firstName,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
  }

  const subscription = await getSubscriptionView({
    subscriptionId: resolved.subscriptionId,
  });
  return NextResponse.json({ ok: true, subscription }, { headers: NO_STORE });
}
