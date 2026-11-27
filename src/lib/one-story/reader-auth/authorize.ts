import "server-only";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  getOneStoryReaderAuthConfigError,
  isOneStoryReaderAuthEnabled,
} from "@/lib/one-story/reader-auth/config";
import {
  readOneStoryReaderSession,
  type OneStoryReaderSession,
} from "@/lib/one-story/reader-auth/session";
import { defaultOneStoryPostAuthHref } from "@/lib/one-story/reader-auth/post-auth-redirect";
import { oneStorySignInHref, type OneStorySurface } from "@/lib/one-story/site";

export type AuthorizedOneStoryReader = OneStoryReaderSession & {
  id: string;
  name: string | null;
  ageConfirmedAt: string | null;
  hasActiveJournalConsent: boolean;
};

/**
 * Server-side reader authorization. Never consults Auth.js / ZOAM User roles.
 */
export async function getAuthorizedOneStoryReader(): Promise<AuthorizedOneStoryReader | null> {
  if (!isOneStoryReaderAuthEnabled()) return null;
  if (getOneStoryReaderAuthConfigError()) return null;

  const session = await readOneStoryReaderSession();
  if (!session) return null;

  const reader = await prisma.oneStoryReader.findUnique({
    where: { id: session.readerId },
    select: {
      id: true,
      email: true,
      name: true,
      ageConfirmedAt: true,
      journalConsentAt: true,
      journalConsentWithdrawnAt: true,
    },
  });
  if (!reader) return null;
  if (normalizeLoose(reader.email) !== normalizeLoose(session.email)) return null;

  const hasActiveJournalConsent = Boolean(
    reader.journalConsentAt && !reader.journalConsentWithdrawnAt,
  );

  return {
    ...session,
    id: reader.id,
    email: reader.email,
    name: reader.name,
    ageConfirmedAt: reader.ageConfirmedAt?.toISOString() ?? null,
    hasActiveJournalConsent,
  };
}

function normalizeLoose(email: string): string {
  return email.trim().toLowerCase();
}

/** Server-side gate for MY JOURNEY / account pages. */
export async function requireOneStoryReader(
  surface: OneStorySurface = "zoam",
): Promise<AuthorizedOneStoryReader> {
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    const next = defaultOneStoryPostAuthHref(surface);
    redirect(`${oneStorySignInHref(surface)}?next=${encodeURIComponent(next)}`);
  }
  return reader;
}
