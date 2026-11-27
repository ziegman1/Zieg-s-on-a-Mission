import "server-only";

import { prisma } from "@/lib/db";
import {
  ONE_STORY_JOURNAL_CONSENT_VERSION,
  ONE_STORY_JOURNAL_CONSENT_WORDING,
} from "@/lib/one-story/privacy/consent-copy";

export function readerHasActiveJournalConsent(reader: {
  journalConsentAt: Date | string | null;
  journalConsentWithdrawnAt?: Date | string | null;
}): boolean {
  if (!reader.journalConsentAt) return false;
  if (reader.journalConsentWithdrawnAt) return false;
  return true;
}

export async function getReaderJournalConsentState(readerId: string): Promise<{
  hasActiveConsent: boolean;
  consentAt: string | null;
  withdrawnAt: string | null;
}> {
  const row = await prisma.oneStoryReader.findUnique({
    where: { id: readerId },
    select: {
      journalConsentAt: true,
      journalConsentWithdrawnAt: true,
    },
  });
  if (!row) {
    return { hasActiveConsent: false, consentAt: null, withdrawnAt: null };
  }
  return {
    hasActiveConsent: readerHasActiveJournalConsent(row),
    consentAt: row.journalConsentAt?.toISOString() ?? null,
    withdrawnAt: row.journalConsentWithdrawnAt?.toISOString() ?? null,
  };
}

export async function recordReaderJournalConsent(readerId: string): Promise<void> {
  await prisma.oneStoryReader.update({
    where: { id: readerId },
    data: {
      journalConsentAt: new Date(),
      journalConsentVersion: ONE_STORY_JOURNAL_CONSENT_VERSION,
      journalConsentWording: ONE_STORY_JOURNAL_CONSENT_WORDING,
      journalConsentWithdrawnAt: null,
    },
  });
}

export async function withdrawReaderJournalConsent(readerId: string): Promise<void> {
  await prisma.oneStoryReader.update({
    where: { id: readerId },
    data: {
      journalConsentWithdrawnAt: new Date(),
      // Keep prior wording/version/timestamp for audit; clear active consent marker via withdrawnAt.
    },
  });
}

export const JOURNAL_CONSENT_REQUIRED_CODE = "journal_consent_required";
export const JOURNAL_CONSENT_REQUIRED_MESSAGE =
  "Please review and accept journal consent before saving a personal reflection.";
