import "server-only";

import { prisma } from "@/lib/db";
import {
  authorizeOneStoryOwnerTesting,
  type OwnerTestingAuthorization,
} from "@/lib/one-story/owner-testing/authorize";
import { getOneStoryOwnerTestingFixtureDays } from "@/lib/one-story/owner-testing/config";
import type { PublishedCatalogDevotion } from "@/lib/one-story/journey/types";
import type { OneStoryReaderSession } from "@/lib/one-story/reader-auth/session";
import type { OneStorySurface } from "@/lib/one-story/site";
import { getOneStoryPathPrefix } from "@/lib/one-story/site";

/**
 * Narrow draft-fixture gate: allowlisted owner-testing sessions may persist
 * against explicitly authorized fixture days only (default 001 + 002).
 * Does not open arbitrary unpublished devotion IDs to reader APIs.
 */
export async function authorizeOwnerTestingFixtureDevotion(
  session: OneStoryReaderSession | null | undefined,
  devotionId: string,
): Promise<
  | { ok: true; authz: Extract<OwnerTestingAuthorization, { ok: true }>; dayNumber: number }
  | { ok: false }
> {
  const authz = authorizeOneStoryOwnerTesting(session);
  if (!authz.ok) return { ok: false };
  if (!devotionId || devotionId.length > 128) return { ok: false };

  const days = getOneStoryOwnerTestingFixtureDays();
  const row = await prisma.oneStoryDevotion.findFirst({
    where: { id: devotionId, dayNumber: { in: [...days] } },
    select: { id: true, dayNumber: true },
  });
  if (!row) return { ok: false };
  return { ok: true, authz, dayNumber: row.dayNumber };
}

export function isOwnerTestingFixtureDay(dayNumber: number): boolean {
  return getOneStoryOwnerTestingFixtureDays().includes(dayNumber);
}

/**
 * Published devotion OR explicitly authorized owner-testing fixture.
 * Used by journal / progress / bookmark mutation paths.
 */
export async function assertPublishedOrOwnerTestingFixture(input: {
  session: OneStoryReaderSession | null | undefined;
  devotionId: string;
}): Promise<
  | { ok: true; via: "published" | "fixture" }
  | { ok: false; status: 403; error: string }
> {
  if (!input.devotionId || input.devotionId.length > 128) {
    return { ok: false, status: 403, error: "This devotion is not available." };
  }

  const published = await prisma.oneStoryDevotion.findFirst({
    where: {
      id: input.devotionId,
      status: "PUBLISHED",
      part: { status: "PUBLISHED" },
    },
    select: { id: true },
  });
  if (published) return { ok: true, via: "published" };

  const fixture = await authorizeOwnerTestingFixtureDevotion(
    input.session,
    input.devotionId,
  );
  if (fixture.ok) return { ok: true, via: "fixture" };

  return { ok: false, status: 403, error: "This devotion is not available." };
}

/**
 * Restricted catalog for MY JOURNEY continue during draft owner testing.
 * Does not alter publication status or public catalog APIs.
 */
export async function listOwnerTestingFixtureCatalog(
  session: OneStoryReaderSession | null | undefined,
): Promise<PublishedCatalogDevotion[]> {
  const authz = authorizeOneStoryOwnerTesting(session);
  if (!authz.ok) return [];

  const days = getOneStoryOwnerTestingFixtureDays();
  const rows = await prisma.oneStoryDevotion.findMany({
    where: { dayNumber: { in: [...days] } },
    orderBy: { dayNumber: "asc" },
    select: {
      id: true,
      dayNumber: true,
      title: true,
      partId: true,
      part: { select: { id: true, partNumber: true, title: true, slug: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    dayNumber: row.dayNumber,
    title: row.title,
    partId: row.partId,
    partNumber: row.part.partNumber,
    partTitle: row.part.title,
    partSlug: row.part.slug,
  }));
}

/** Day URL base that serves draft fixtures without publishing. */
export function ownerTestingDayBase(surface: OneStorySurface): string {
  return `${getOneStoryPathPrefix(surface)}/owner-testing/day`;
}
