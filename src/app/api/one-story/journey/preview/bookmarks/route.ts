import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import {
  addBookmark,
  isDevotionBookmarked,
  removeBookmark,
} from "@/lib/one-story/journey/bookmarks";
import { ONE_STORY_INTERACTIVE_PREVIEW_READER_ID } from "@/lib/one-story/preview/constants";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};
const PREVIEW_READER = ONE_STORY_INTERACTIVE_PREVIEW_READER_ID;

const bodySchema = z.object({
  devotionId: z.string().min(1).max(128),
  bookmarked: z.boolean(),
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
  const bookmarked = await isDevotionBookmarked({
    readerId: PREVIEW_READER,
    devotionId,
    forceMock: true,
  });
  return NextResponse.json({ bookmarked, simulated: true }, { headers: NO_STORE });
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
  if (parsed.data.bookmarked) {
    await addBookmark({
      readerId: PREVIEW_READER,
      devotionId: parsed.data.devotionId,
      forceMock: true,
    });
  } else {
    await removeBookmark({
      readerId: PREVIEW_READER,
      devotionId: parsed.data.devotionId,
      forceMock: true,
    });
  }
  return NextResponse.json(
    { bookmarked: parsed.data.bookmarked, simulated: true },
    { headers: NO_STORE },
  );
}
