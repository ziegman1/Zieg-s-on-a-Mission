import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  ACCOUNT_PREVIEW_READER_ID,
  seedAccountPreviewScenario,
} from "@/lib/one-story/account/preview-seed";
import {
  getReaderProfile,
  updateReaderDisplayName,
} from "@/lib/one-story/account/profile";
import { ONE_STORY_DISPLAY_NAME_MAX } from "@/lib/one-story/account/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  name: z.string().max(ONE_STORY_DISPLAY_NAME_MAX).nullable().optional(),
});

export async function PATCH(req: Request) {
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
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const result = await updateReaderDisplayName({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    name: parsed.data.name ?? null,
    forceMock: true,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  }
  const profile = await getReaderProfile({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    forceMock: true,
  });
  return NextResponse.json({ ok: true, name: result.name, profile }, { headers: NO_STORE });
}
