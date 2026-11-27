import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import {
  AGE_ELIGIBILITY_REQUIRED_MESSAGE,
  recordReaderAgeEligibility,
} from "@/lib/one-story/privacy/age-eligibility";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

const bodySchema = z.object({
  ageConfirmed: z.literal(true),
});

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: AGE_ELIGIBILITY_REQUIRED_MESSAGE },
      { status: 400, headers: NO_STORE },
    );
  }

  await recordReaderAgeEligibility(reader.id);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
