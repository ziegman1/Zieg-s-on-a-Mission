import { NextResponse } from "next/server";
import { z } from "zod";
import { isOneStoryAccountManagementEnabled } from "@/lib/one-story/account/config";
import { deleteReaderAccount } from "@/lib/one-story/account/deletion";
import { checkAccountDeletionRateLimit } from "@/lib/one-story/account/export/rate-limit";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  confirmation: z.string().min(1).max(32),
});

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  if (!isOneStoryAccountManagementEnabled() || !isOneStoryReaderAuthEnabled()) {
    return NextResponse.json({ error: "Not available." }, { status: 503, headers: NO_STORE });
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
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const rl = await checkAccountDeletionRateLimit(reader.id);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      {
        status: 429,
        headers: { ...NO_STORE, "Retry-After": String(rl.retryAfterSec) },
      },
    );
  }

  const result = await deleteReaderAccount({
    readerId: reader.id,
    sessionId: reader.sessionId,
    confirmation: parsed.data.confirmation,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: NO_STORE },
    );
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
