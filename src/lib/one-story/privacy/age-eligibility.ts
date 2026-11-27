import "server-only";

import { prisma } from "@/lib/db";
import {
  ONE_STORY_AGE_ELIGIBILITY_VERSION,
  ONE_STORY_AGE_ELIGIBILITY_WORDING,
} from "@/lib/one-story/privacy/consent-copy";
import { normalizeReaderEmail } from "@/lib/one-story/reader-auth/config";

export function readerHasAgeEligibility(reader: {
  ageConfirmedAt: Date | string | null;
}): boolean {
  return Boolean(reader.ageConfirmedAt);
}

export async function readerNeedsAgeEligibilityByEmail(
  email: string,
): Promise<boolean> {
  const emailNormalized = normalizeReaderEmail(email);
  if (!emailNormalized) return true;
  const row = await prisma.oneStoryReader.findUnique({
    where: { emailNormalized },
    select: { ageConfirmedAt: true },
  });
  if (!row) return true;
  return !row.ageConfirmedAt;
}

export async function recordReaderAgeEligibility(readerId: string): Promise<void> {
  const existing = await prisma.oneStoryReader.findUnique({
    where: { id: readerId },
    select: { ageConfirmedAt: true },
  });
  if (!existing || existing.ageConfirmedAt) return;
  await prisma.oneStoryReader.update({
    where: { id: readerId },
    data: {
      ageConfirmedAt: new Date(),
      ageConfirmationVersion: ONE_STORY_AGE_ELIGIBILITY_VERSION,
      ageConfirmationWording: ONE_STORY_AGE_ELIGIBILITY_WORDING,
    },
  });
}

export const AGE_ELIGIBILITY_REQUIRED_MESSAGE =
  "Please confirm that you are 18 years of age or older to continue.";
