import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  ACCOUNT_PREVIEW_READER_ID,
  ACCOUNT_PREVIEW_SESSION_ID,
  seedAccountPreviewScenario,
} from "@/lib/one-story/account/preview-seed";
import { deleteReaderAccount } from "@/lib/one-story/account/deletion";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  confirmation: z.string().min(1).max(32),
  scenario: z.enum(["default", "expired-session"]).optional(),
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

  seedAccountPreviewScenario(parsed.data.scenario ?? "default");

  const result = await deleteReaderAccount({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    sessionId: ACCOUNT_PREVIEW_SESSION_ID,
    confirmation: parsed.data.confirmation,
    forceMock: true,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, simulated: true },
      { status: result.status, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: true, simulated: true, note: "Preview deletion cleared mock store only." },
    { headers: NO_STORE },
  );
}
