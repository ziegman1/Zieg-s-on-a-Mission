import { NextResponse } from "next/server";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { signOutOneStoryReader } from "@/lib/one-story/reader-auth/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  await signOutOneStoryReader();
  return NextResponse.json({ ok: true });
}
