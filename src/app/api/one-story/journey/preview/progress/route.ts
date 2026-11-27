import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import {
  getProgressForDevotion,
  listCompletedDevotionIds,
  setDevotionCompleted,
} from "@/lib/one-story/journey/progress";
import { selectNextIncompleteDevotion } from "@/lib/one-story/journey/next-incomplete";
import { listAdminPreviewCatalog } from "@/lib/one-story/preview/admin-catalog";
import { ONE_STORY_INTERACTIVE_PREVIEW_READER_ID } from "@/lib/one-story/preview/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};
const PREVIEW_READER = ONE_STORY_INTERACTIVE_PREVIEW_READER_ID;

const bodySchema = z.object({
  devotionId: z.string().min(1).max(128),
  completed: z.boolean(),
});

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  const devotionId = new URL(req.url).searchParams.get("devotionId")?.trim();
  if (!devotionId) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const progress = await getProgressForDevotion({
    readerId: PREVIEW_READER,
    devotionId,
    forceMock: true,
  });
  return NextResponse.json({ progress, simulated: true }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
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
  const progress = await setDevotionCompleted({
    readerId: PREVIEW_READER,
    devotionId: parsed.data.devotionId,
    completed: parsed.data.completed,
    forceMock: true,
  });
  const catalog = await listAdminPreviewCatalog().catch(() => []);
  const completed = await listCompletedDevotionIds(PREVIEW_READER, true);
  const next = selectNextIncompleteDevotion(catalog, completed);
  return NextResponse.json({ progress, next, simulated: true }, { headers: NO_STORE });
}
