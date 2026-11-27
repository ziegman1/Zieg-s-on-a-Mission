import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  ACCOUNT_PREVIEW_READER_ID,
  ACCOUNT_PREVIEW_SESSION_ID,
  seedAccountPreviewScenario,
} from "@/lib/one-story/account/preview-seed";
import {
  listReaderSessions,
  resolveSessionIdFromPublicId,
  revokeAllReaderSessions,
  revokeOtherReaderSessions,
  revokeReaderSession,
} from "@/lib/one-story/account/sessions";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("revoke"), publicId: z.string().min(4).max(64) }),
  z.object({ action: z.literal("revoke_others") }),
  z.object({ action: z.literal("revoke_all") }),
]);

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
  }
  seedAccountPreviewScenario("default");
  const sessions = await listReaderSessions({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    currentSessionId: ACCOUNT_PREVIEW_SESSION_ID,
    forceMock: true,
  });
  return NextResponse.json({ sessions, simulated: true }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
  }
  seedAccountPreviewScenario("default");

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const parsed = actionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  if (parsed.data.action === "revoke") {
    const sessionId = await resolveSessionIdFromPublicId({
      readerId: ACCOUNT_PREVIEW_READER_ID,
      publicId: parsed.data.publicId,
      forceMock: true,
    });
    if (!sessionId) {
      return NextResponse.json({ error: "Session not found." }, { status: 404, headers: NO_STORE });
    }
    const result = await revokeReaderSession({
      readerId: ACCOUNT_PREVIEW_READER_ID,
      sessionId,
      currentSessionId: ACCOUNT_PREVIEW_SESSION_ID,
      forceMock: true,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
    }
    return NextResponse.json(
      { ok: true, signedOutCurrent: result.signedOutCurrent, simulated: true },
      { headers: NO_STORE },
    );
  }

  if (parsed.data.action === "revoke_others") {
    const result = await revokeOtherReaderSessions({
      readerId: ACCOUNT_PREVIEW_READER_ID,
      currentSessionId: ACCOUNT_PREVIEW_SESSION_ID,
      forceMock: true,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
    }
    return NextResponse.json(
      { ok: true, revoked: result.revoked, simulated: true },
      { headers: NO_STORE },
    );
  }

  await revokeAllReaderSessions({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    forceMock: true,
  });
  return NextResponse.json(
    { ok: true, signedOutEverywhere: true, simulated: true },
    { headers: NO_STORE },
  );
}
