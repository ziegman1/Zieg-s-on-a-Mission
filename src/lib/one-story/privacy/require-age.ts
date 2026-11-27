import "server-only";

import { NextResponse } from "next/server";
import type { AuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import {
  AGE_ELIGIBILITY_REQUIRED_MESSAGE,
  readerHasAgeEligibility,
} from "@/lib/one-story/privacy/age-eligibility";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

/**
 * Personal-feature API gate: existing readers without recorded eligibility
 * must confirm before mutations/reads that are not public devotion content.
 */
export function rejectIfMissingAgeEligibility(
  reader: AuthorizedOneStoryReader,
): NextResponse | null {
  if (readerHasAgeEligibility({ ageConfirmedAt: reader.ageConfirmedAt })) {
    return null;
  }
  return NextResponse.json(
    {
      error: AGE_ELIGIBILITY_REQUIRED_MESSAGE,
      code: "age_eligibility_required",
    },
    { status: 403, headers: NO_STORE },
  );
}
