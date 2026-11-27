import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

/** In-memory only — admin preview never writes production consent rows. */
let previewConsent: {
  hasActiveConsent: boolean;
  consentAt: string | null;
  withdrawnAt: string | null;
} = {
  hasActiveConsent: false,
  consentAt: null,
  withdrawnAt: null,
};

const postSchema = z.object({
  consent: z.literal(true),
});

const deleteSchema = z.object({
  withdraw: z.literal(true),
  acknowledged: z.literal(true),
});

export async function GET(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
  }
  return NextResponse.json(previewConsent, { headers: NO_STORE });
}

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
  if (!postSchema.safeParse(json).success) {
    return NextResponse.json(
      { error: "Please confirm journal consent to continue." },
      { status: 400, headers: NO_STORE },
    );
  }
  previewConsent = {
    hasActiveConsent: true,
    consentAt: new Date().toISOString(),
    withdrawnAt: null,
  };
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function DELETE(req: Request) {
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
  if (!deleteSchema.safeParse(json).success) {
    return NextResponse.json(
      { error: "Confirm that you understand withdrawal stops new journal saves." },
      { status: 400, headers: NO_STORE },
    );
  }
  previewConsent = {
    hasActiveConsent: false,
    consentAt: previewConsent.consentAt,
    withdrawnAt: new Date().toISOString(),
  };
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
