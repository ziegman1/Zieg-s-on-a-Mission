import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  deleteJournalEntryForReader,
  getJournalEntryForReader,
  saveJournalEntryForReader,
} from "@/lib/one-story/journal/service";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { ONE_STORY_INTERACTIVE_PREVIEW_READER_ID } from "@/lib/one-story/preview/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

/** Isolated mock reader id for admin preview — never a real OneStoryReader row. */
const PREVIEW_READER_ID = ONE_STORY_INTERACTIVE_PREVIEW_READER_ID;

const saveSchema = z.object({
  plaintext: z.string().max(50_000),
  expectedRevision: z.number().int().min(0),
  /** When true, this save fails (preview testing). */
  simulateFailure: z.boolean().optional(),
});

type Ctx = { params: Promise<{ devotionId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  const { devotionId } = await ctx.params;
  const entry = await getJournalEntryForReader({
    readerId: PREVIEW_READER_ID,
    devotionId,
    forceMock: true,
    allowUnpublished: true,
  });
  return NextResponse.json(
    { entry, simulated: true, notice: "Admin preview · simulated persistence only" },
    { status: 200, headers: NO_STORE },
  );
}

export async function PUT(req: Request, ctx: Ctx) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const { devotionId } = await ctx.params;
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const parsed = saveSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  if (parsed.data.simulateFailure) {
    return NextResponse.json(
      { error: "Simulated save failure for preview testing.", code: "unavailable" },
      { status: 503, headers: NO_STORE },
    );
  }

  const result = await saveJournalEntryForReader({
    readerId: PREVIEW_READER_ID,
    devotionId,
    plaintext: parsed.data.plaintext,
    expectedRevision: parsed.data.expectedRevision,
    forceMock: true,
    allowUnpublished: true,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code, current: result.current ?? null, simulated: true },
      { status: result.status, headers: NO_STORE },
    );
  }

  return NextResponse.json(
    { entry: result.entry, simulated: true },
    { status: 200, headers: NO_STORE },
  );
}

export async function DELETE(req: Request, ctx: Ctx) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  const { devotionId } = await ctx.params;
  await deleteJournalEntryForReader({
    readerId: PREVIEW_READER_ID,
    devotionId,
    forceMock: true,
  });
  return NextResponse.json({ ok: true, simulated: true }, { status: 200, headers: NO_STORE });
}
