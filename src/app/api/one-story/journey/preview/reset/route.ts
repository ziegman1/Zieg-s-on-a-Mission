import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { ONE_STORY_INTERACTIVE_PREVIEW_READER_ID } from "@/lib/one-story/preview/constants";
import { resetInteractivePreviewReader } from "@/lib/one-story/preview/reset-interactive";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

/**
 * Admin-only: clear interactive simulated reader activity (mock only).
 * Does not touch production tables or fictional scenario fixtures.
 */
export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  resetInteractivePreviewReader(ONE_STORY_INTERACTIVE_PREVIEW_READER_ID);

  return NextResponse.json(
    {
      ok: true,
      simulated: true,
      readerId: ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
      notice: "Interactive simulated journey cleared · mock memory only",
    },
    { status: 200, headers: NO_STORE },
  );
}
