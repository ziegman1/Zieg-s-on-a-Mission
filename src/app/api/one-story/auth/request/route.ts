import { NextResponse } from "next/server";
import { z } from "zod";
import { getTrustedClientIp } from "@/lib/one-story/reader-auth/client-ip";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { requestOneStoryReaderMagicLink } from "@/lib/one-story/reader-auth/service";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  email: z.string().max(254),
  ageConfirmed: z.boolean().optional(),
});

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
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const result = await requestOneStoryReaderMagicLink({
    email: parsed.data.email,
    requestIp: getTrustedClientIp(req),
    ageConfirmed: parsed.data.ageConfirmed === true,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    message: result.message,
  });
}
