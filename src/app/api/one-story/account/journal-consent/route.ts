import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import {
  getReaderJournalConsentState,
  recordReaderJournalConsent,
  withdrawReaderJournalConsent,
} from "@/lib/one-story/privacy/journal-consent";
import { rejectIfMissingAgeEligibility } from "@/lib/one-story/privacy/require-age";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

const postSchema = z.object({
  consent: z.literal(true),
});

const deleteSchema = z.object({
  withdraw: z.literal(true),
  acknowledged: z.literal(true),
});

export async function GET(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }
  const ageBlockGet = rejectIfMissingAgeEligibility(reader);
  if (ageBlockGet) return ageBlockGet;
  const state = await getReaderJournalConsentState(reader.id);
  return NextResponse.json(state, { headers: NO_STORE });
}

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }
  const ageBlockPost = rejectIfMissingAgeEligibility(reader);
  if (ageBlockPost) return ageBlockPost;
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const parsed = postSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please confirm journal consent to continue." },
      { status: 400, headers: NO_STORE },
    );
  }
  await recordReaderJournalConsent(reader.id);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** Withdraw journal consent (does not delete entries by itself). */
export async function DELETE(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }
  const ageBlockDelete = rejectIfMissingAgeEligibility(reader);
  if (ageBlockDelete) return ageBlockDelete;
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const parsed = deleteSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "Confirm that you understand withdrawal stops new journal saves. Export or delete entries first if you wish.",
      },
      { status: 400, headers: NO_STORE },
    );
  }
  await withdrawReaderJournalConsent(reader.id);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
