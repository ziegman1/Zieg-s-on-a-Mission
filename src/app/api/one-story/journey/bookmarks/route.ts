import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import {
  addBookmark,
  isDevotionBookmarked,
  removeBookmark,
} from "@/lib/one-story/journey/bookmarks";
import { assertPublishedOrOwnerTestingFixture } from "@/lib/one-story/owner-testing/fixture";
import { rejectIfMissingAgeEligibility } from "@/lib/one-story/privacy/require-age";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  devotionId: z.string().min(1).max(128),
  bookmarked: z.boolean(),
});

export async function GET(req: Request) {
  if (!isOneStoryJourneyEnabled() || !isOneStoryReaderAuthEnabled()) {
    return NextResponse.json({ error: "Not available." }, { status: 503, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }
  const ageBlock = rejectIfMissingAgeEligibility(reader);
  if (ageBlock) return ageBlock;
  const devotionId = new URL(req.url).searchParams.get("devotionId")?.trim();
  if (!devotionId) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const bookmarked = await isDevotionBookmarked({
    readerId: reader.id,
    devotionId,
  });
  return NextResponse.json({ bookmarked }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  if (!isOneStoryJourneyEnabled() || !isOneStoryReaderAuthEnabled()) {
    return NextResponse.json({ error: "Not available." }, { status: 503, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }
  const ageBlock = rejectIfMissingAgeEligibility(reader);
  if (ageBlock) return ageBlock;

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
    const access = await assertPublishedOrOwnerTestingFixture({
      session: reader,
      devotionId: parsed.data.devotionId,
    });
    if (!access.ok) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status, headers: NO_STORE },
      );
    }
  }

  const result = parsed.data.bookmarked
    ? await addBookmark({ readerId: reader.id, devotionId: parsed.data.devotionId })
    : await removeBookmark({ readerId: reader.id, devotionId: parsed.data.devotionId });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  }
  return NextResponse.json(
    { bookmarked: parsed.data.bookmarked },
    { headers: NO_STORE },
  );
}
