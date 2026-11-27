import { NextResponse } from "next/server";
import { z } from "zod";
import { getTrustedClientIp } from "@/lib/one-story/reader-auth/client-ip";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import {
  isOneStorySubscriptionsEnabled,
  ONE_STORY_FIRST_NAME_MAX,
} from "@/lib/one-story/subscriptions/config";
import { requestOneStorySubscription } from "@/lib/one-story/subscriptions/service";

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
  ageConfirmed: z.boolean().optional(),
});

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

  const result = await requestOneStorySubscription({
    email: parsed.data.email,
    firstName: parsed.data.firstName,
    consent: parsed.data.consent,
    ageConfirmed: parsed.data.ageConfirmed === true,
    requestIp: getTrustedClientIp(req),
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: true, message: result.message },
    { headers: NO_STORE },
  );
}
