import "server-only";

import { prisma } from "@/lib/db";
import { buildDevotionEmailContentFromRecord } from "@/lib/one-story/email/build-from-devotion";
import { renderDevotionEmail } from "@/lib/one-story/email/devotion-email";
import { OS_EMAIL_LAYOUT } from "@/lib/one-story/email/brand";
import { normalizeScripturePassages } from "@/lib/one-story/scripture";

export type DevotionEmailSizeRow = {
  dayNumber: number;
  title: string;
  status: string;
  htmlBytes: number;
  textBytes: number;
  approachesGmailClip: boolean;
  translations: string[];
};

export type DevotionEmailSizeAudit = {
  partNumber: number;
  partTitle: string;
  devotionCount: number;
  warnThresholdBytes: number;
  clipThresholdBytes: number;
  maxHtmlBytes: number;
  maxDayNumber: number | null;
  rows: DevotionEmailSizeRow[];
  translationsSeen: string[];
  clippedRiskDays: number[];
};

/**
 * Read-only HTML size audit for Part N devotionals (default Part I).
 * Does not mutate or publish drafts.
 */
export async function auditPartDevotionEmailSizes(
  partNumber = 1,
): Promise<DevotionEmailSizeAudit | null> {
  const part = await prisma.oneStoryPart.findFirst({
    where: { partNumber },
    select: {
      id: true,
      partNumber: true,
      title: true,
      status: true,
      coverImageUrl: true,
      coverImagePath: true,
      songTitle: true,
      audioUrl: true,
      musicVideoUrl: true,
    },
  });
  if (!part) return null;

  const rows = await prisma.oneStoryDevotion.findMany({
    where: { partId: part.id },
    orderBy: { dayNumber: "asc" },
    select: {
      id: true,
      partId: true,
      dayNumber: true,
      slug: true,
      title: true,
      lyrics: true,
      thought: true,
      scripture: true,
      reflection: true,
      response: true,
      prayer: true,
      status: true,
      publishedAt: true,
      pdfUrl: true,
      pdfPath: true,
      contentVersion: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const translationsSeen = new Set<string>();
  const outRows: DevotionEmailSizeRow[] = [];
  let maxHtmlBytes = 0;
  let maxDayNumber: number | null = null;

  for (const row of rows) {
    const scripture = normalizeScripturePassages(row.scripture);
    for (const s of scripture) {
      if (s.translation?.trim()) translationsSeen.add(s.translation.trim());
    }

    const content = await buildDevotionEmailContentFromRecord({
      devotion: {
        ...row,
        scripture,
        publishedAt: row.publishedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        part: {
          id: part.id,
          partNumber: part.partNumber,
          title: part.title,
          slug: "",
          status: part.status,
        },
      },
      part,
      requirePublishedAssets: false,
    });
    const rendered = renderDevotionEmail(content);
    if (rendered.estimatedHtmlBytes > maxHtmlBytes) {
      maxHtmlBytes = rendered.estimatedHtmlBytes;
      maxDayNumber = row.dayNumber;
    }
    outRows.push({
      dayNumber: row.dayNumber,
      title: row.title,
      status: row.status,
      htmlBytes: rendered.estimatedHtmlBytes,
      textBytes: Buffer.byteLength(rendered.text, "utf8"),
      approachesGmailClip: rendered.approachesGmailClip,
      translations: [
        ...new Set(
          scripture
            .map((s) => s.translation?.trim())
            .filter((t): t is string => Boolean(t)),
        ),
      ],
    });
  }

  return {
    partNumber: part.partNumber,
    partTitle: part.title,
    devotionCount: outRows.length,
    warnThresholdBytes: Math.floor(OS_EMAIL_LAYOUT.gmailClipWarnBytes * 0.85),
    clipThresholdBytes: OS_EMAIL_LAYOUT.gmailClipWarnBytes,
    maxHtmlBytes,
    maxDayNumber,
    rows: outRows,
    translationsSeen: [...translationsSeen].sort(),
    clippedRiskDays: outRows.filter((r) => r.approachesGmailClip).map((r) => r.dayNumber),
  };
}
