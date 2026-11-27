import { NextResponse } from "next/server";
import { isOneStoryAccountManagementEnabled } from "@/lib/one-story/account/config";
import { buildPersonalDataPackage } from "@/lib/one-story/account/export/data-package";
import { checkPersonalDataExportRateLimit } from "@/lib/one-story/account/export/rate-limit";
import { sessionHasFreshAuth } from "@/lib/one-story/account/sessions";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

/** Complete personal data export — requires fresh authentication. */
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

  const fresh = await sessionHasFreshAuth({ sessionId: reader.sessionId });
  if (!fresh) {
    return NextResponse.json(
      {
        error: "Please re-verify your sign-in before downloading your complete personal data.",
        code: "fresh_auth",
      },
      { status: 401, headers: NO_STORE },
    );
  }

  const rl = await checkPersonalDataExportRateLimit(reader.id);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many export requests. Please try again later." },
      {
        status: 429,
        headers: { ...NO_STORE, "Retry-After": String(rl.retryAfterSec) },
      },
    );
  }

  const result = await buildPersonalDataPackage({ readerId: reader.id });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: NO_STORE },
    );
  }

  return new NextResponse(result.body, {
    status: 200,
    headers: {
      ...NO_STORE,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${result.filename}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
