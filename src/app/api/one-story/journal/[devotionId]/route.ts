import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { isOneStoryJournalEnabled } from "@/lib/one-story/journal/config";
import {
  deleteJournalEntryForReader,
  getJournalEntryForReader,
  saveJournalEntryForReader,
} from "@/lib/one-story/journal/service";
import { authorizeOwnerTestingFixtureDevotion } from "@/lib/one-story/owner-testing/fixture";
import { rejectIfMissingAgeEligibility } from "@/lib/one-story/privacy/require-age";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const saveSchema = z.object({
  plaintext: z.string().max(50_000),
  expectedRevision: z.number().int().min(0),
});

type Ctx = { params: Promise<{ devotionId: string }> };

async function requireJournalReader(): Promise<
  | { reader: NonNullable<Awaited<ReturnType<typeof getAuthorizedOneStoryReader>>> }
  | { error: NextResponse }
> {
  if (!isOneStoryJournalEnabled()) {
    return {
      error: NextResponse.json(
        { error: "Journaling is not available." },
        { status: 503, headers: NO_STORE },
      ),
    };
  }
  if (!isOneStoryReaderAuthEnabled()) {
    return {
      error: NextResponse.json(
        { error: "Reader authentication is not available." },
        { status: 503, headers: NO_STORE },
      ),
    };
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return {
      error: NextResponse.json(
        { error: "Sign in required." },
        { status: 401, headers: NO_STORE },
      ),
    };
  }
  const ageBlock = rejectIfMissingAgeEligibility(reader);
  if (ageBlock) return { error: ageBlock };
  return { reader };
}

/** Unpublished journal persistence only for the explicit owner-testing fixture devotion. */
async function allowUnpublishedForFixture(
  reader: NonNullable<Awaited<ReturnType<typeof getAuthorizedOneStoryReader>>>,
  devotionId: string,
): Promise<boolean> {
  const gate = await authorizeOwnerTestingFixtureDevotion(reader, devotionId);
  return gate.ok;
}

export async function GET(_req: Request, ctx: Ctx) {
  const gate = await requireJournalReader();
  if ("error" in gate) return gate.error;
  const { devotionId } = await ctx.params;
  if (!devotionId || devotionId.length > 128) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const entry = await getJournalEntryForReader({
    readerId: gate.reader.id,
    devotionId,
    allowUnpublished: await allowUnpublishedForFixture(gate.reader, devotionId),
  });

  return NextResponse.json(
    { entry },
    { status: 200, headers: NO_STORE },
  );
}

export async function PUT(req: Request, ctx: Ctx) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: NO_STORE },
    );
  }

  const gate = await requireJournalReader();
  if ("error" in gate) return gate.error;

  const { devotionId } = await ctx.params;
  if (!devotionId || devotionId.length > 128) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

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

  const result = await saveJournalEntryForReader({
    readerId: gate.reader.id,
    devotionId,
    plaintext: parsed.data.plaintext,
    expectedRevision: parsed.data.expectedRevision,
    allowUnpublished: await allowUnpublishedForFixture(gate.reader, devotionId),
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code, current: result.current ?? null },
      { status: result.status, headers: NO_STORE },
    );
  }

  return NextResponse.json({ entry: result.entry }, { status: 200, headers: NO_STORE });
}

export async function DELETE(req: Request, ctx: Ctx) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: NO_STORE },
    );
  }

  const gate = await requireJournalReader();
  if ("error" in gate) return gate.error;

  const { devotionId } = await ctx.params;
  if (!devotionId || devotionId.length > 128) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const result = await deleteJournalEntryForReader({
    readerId: gate.reader.id,
    devotionId,
    allowUnpublished: await allowUnpublishedForFixture(gate.reader, devotionId),
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status, headers: NO_STORE },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}
