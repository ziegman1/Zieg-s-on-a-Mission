import { NextResponse } from "next/server";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { signOutOneStoryReader } from "@/lib/one-story/reader-auth/service";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json(
      { error: "Invalid request origin.", ok: false },
      { status: 403, headers: NO_STORE },
    );
  }
  const result = await signOutOneStoryReader();
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, ok: false },
      { status: 503, headers: NO_STORE },
    );
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
