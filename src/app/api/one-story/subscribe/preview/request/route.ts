import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { ONE_STORY_FIRST_NAME_MAX } from "@/lib/one-story/subscriptions/config";
import { requestOneStorySubscription } from "@/lib/one-story/subscriptions/service";
import { seedSubscriptionPreviewScenario } from "@/lib/one-story/subscriptions/mock-store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  email: z.string().max(254),
  firstName: z.string().max(ONE_STORY_FIRST_NAME_MAX).optional().nullable(),
  consent: z.boolean(),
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

  if (parsed.data.scenario === "duplicate") {
    seedSubscriptionPreviewScenario("duplicate");
  } else if (parsed.data.scenario === "delivery-failure") {
    seedSubscriptionPreviewScenario("delivery-failure");
  }

  const result = await requestOneStorySubscription({
    email: parsed.data.email,
    firstName: parsed.data.firstName,
    consent: parsed.data.consent,
    consentSource: "admin_preview",
    forceMock: true,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, simulated: true },
      { status: result.status, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: true, message: result.message, simulated: true },
    { headers: NO_STORE },
  );
}
