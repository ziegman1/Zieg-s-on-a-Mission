import { NextResponse } from "next/server";
import { z } from "zod";
import { getTrustedClientIp } from "@/lib/one-story/reader-auth/client-ip";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { confirmOneStoryReaderMagicLink } from "@/lib/one-story/reader-auth/service";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  token: z.string().min(1).max(256),
});

/**
 * POST-only consumption so email security scanners that prefetch GET links
 * cannot burn single-use tokens.
 */
export async function POST(req: Request) {
  if (!isOneStoryReaderAuthEnabled()) {
    return NextResponse.json(
      { error: "Reader authentication is not available." },
      { status: 503 },
    );
  }

  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "This sign-in link is invalid or has expired." },
      { status: 400 },
    );
  }

  const result = await confirmOneStoryReaderMagicLink({
    token: parsed.data.token,
    requestIp: getTrustedClientIp(req),
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json(
    { error: "Use the confirmation button on the sign-in page." },
    { status: 405 },
  );
}
