import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import {
  getProgressForDevotion,
  setDevotionCompleted,
  listCompletedDevotionIds,
} from "@/lib/one-story/journey/progress";
import { selectNextIncompleteDevotion } from "@/lib/one-story/journey/next-incomplete";
import { listPublishedCatalog } from "@/lib/one-story/journey/catalog";
import {
  assertPublishedOrOwnerTestingFixture,
  listOwnerTestingFixtureCatalog,
} from "@/lib/one-story/owner-testing/fixture";
import { authorizeOneStoryOwnerTesting } from "@/lib/one-story/owner-testing/authorize";
import { rejectIfMissingAgeEligibility } from "@/lib/one-story/privacy/require-age";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const bodySchema = z.object({
  devotionId: z.string().min(1).max(128),
  completed: z.boolean(),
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
  const progress = await getProgressForDevotion({
    readerId: reader.id,
    devotionId,
  });
  return NextResponse.json({ progress }, { headers: NO_STORE });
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

  const progress = await setDevotionCompleted({
    readerId: reader.id,
    devotionId: parsed.data.devotionId,
    completed: parsed.data.completed,
  });

  let catalog = await listPublishedCatalog().catch(() => []);
  if (catalog.length === 0 && authorizeOneStoryOwnerTesting(reader).ok) {
    catalog = await listOwnerTestingFixtureCatalog(reader);
  }
  const completed = await listCompletedDevotionIds(reader.id);
  const next = selectNextIncompleteDevotion(catalog, completed);

  return NextResponse.json({ progress, next }, { headers: NO_STORE });
}
