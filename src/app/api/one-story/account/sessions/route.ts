import { NextResponse } from "next/server";
import { z } from "zod";
import { isOneStoryAccountManagementEnabled } from "@/lib/one-story/account/config";
import {
  listReaderSessions,
  resolveSessionIdFromPublicId,
  revokeAllReaderSessions,
  revokeOtherReaderSessions,
  revokeReaderSession,
} from "@/lib/one-story/account/sessions";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("revoke"),
    publicId: z.string().min(4).max(64),
  }),
  z.object({ action: z.literal("revoke_others") }),
  z.object({ action: z.literal("revoke_all") }),
]);

export async function GET() {
  if (!isOneStoryAccountManagementEnabled() || !isOneStoryReaderAuthEnabled()) {
    return NextResponse.json({ error: "Not available." }, { status: 503, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }
  const sessions = await listReaderSessions({
    readerId: reader.id,
    currentSessionId: reader.sessionId,
  });
  return NextResponse.json({ sessions }, { headers: NO_STORE });
}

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
  const parsed = actionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  if (parsed.data.action === "revoke") {
    const sessionId = await resolveSessionIdFromPublicId({
      readerId: reader.id,
      publicId: parsed.data.publicId,
    });
    if (!sessionId) {
      return NextResponse.json({ error: "Session not found." }, { status: 404, headers: NO_STORE });
    }
    const result = await revokeReaderSession({
      readerId: reader.id,
      sessionId,
      currentSessionId: reader.sessionId,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { ok: true, signedOutCurrent: result.signedOutCurrent },
      { headers: NO_STORE },
    );
  }

  if (parsed.data.action === "revoke_others") {
    const result = await revokeOtherReaderSessions({
      readerId: reader.id,
      currentSessionId: reader.sessionId,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE },
      );
    }
    return NextResponse.json({ ok: true, revoked: result.revoked }, { headers: NO_STORE });
  }

  await revokeAllReaderSessions({ readerId: reader.id });
  return NextResponse.json({ ok: true, signedOutEverywhere: true }, { headers: NO_STORE });
}
