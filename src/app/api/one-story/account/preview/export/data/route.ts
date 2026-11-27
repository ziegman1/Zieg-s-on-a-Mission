import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  ACCOUNT_PREVIEW_READER_ID,
  ACCOUNT_PREVIEW_SESSION_ID,
  seedAccountPreviewScenario,
} from "@/lib/one-story/account/preview-seed";
import { buildPersonalDataPackage } from "@/lib/one-story/account/export/data-package";
import { sessionHasFreshAuth } from "@/lib/one-story/account/sessions";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
  }

  const url = new URL(req.url);
  const scenario =
    url.searchParams.get("scenario") === "expired-session"
      ? "expired-session"
      : "default";
  seedAccountPreviewScenario(scenario);

  const fresh = await sessionHasFreshAuth({
    sessionId: ACCOUNT_PREVIEW_SESSION_ID,
    forceMock: true,
  });
  if (!fresh) {
    return NextResponse.json(
      {
        error: "Please re-verify your sign-in before downloading your complete personal data.",
        code: "fresh_auth",
        simulated: true,
      },
      { status: 401, headers: NO_STORE },
    );
  }

  const result = await buildPersonalDataPackage({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    forceMock: true,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, simulated: true },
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
