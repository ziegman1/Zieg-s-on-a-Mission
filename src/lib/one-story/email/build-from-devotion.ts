import "server-only";

import { formatDayNumber } from "@/lib/one-story/day-url";
import {
  getConfiguredMailingAddress,
  type DevotionEmailContent,
} from "@/lib/one-story/email/devotion-email";
import { OS_EMAIL_PREVIEW_FICTIONAL } from "@/lib/one-story/email/brand";
import { resolveDevotionEmailMultimedia } from "@/lib/one-story/email/multimedia-links";
import { getConfiguredOneStoryPublicOrigin } from "@/lib/one-story/site";
import type { OneStoryDevotionRecord, OneStoryPartRecord } from "@/lib/one-story/types";

/**
 * Build devotion email content for admin preview or size audit.
 * Uses fictional subscriber credentials — never real manage/unsub tokens.
 * Draft content is allowed only in authorized admin contexts.
 */
export async function buildDevotionEmailContentFromRecord(input: {
  devotion: OneStoryDevotionRecord;
  part?: Pick<
    OneStoryPartRecord,
    | "id"
    | "partNumber"
    | "title"
    | "status"
    | "coverImageUrl"
    | "coverImagePath"
    | "songTitle"
    | "audioUrl"
    | "musicVideoUrl"
  > | null;
  /** When true, include multimedia only if part is PUBLISHED (production rule). */
  requirePublishedAssets?: boolean;
}): Promise<DevotionEmailContent> {
  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";
  const devotionPath = `/day/${formatDayNumber(input.devotion.dayNumber)}`;
  const part = input.part ?? input.devotion.part ?? null;

  let multimedia = {
    listenUrl: null as string | null,
    watchUrl: null as string | null,
    pdfUrl: null as string | null,
  };

  if (part) {
    const assetsOk = !input.requirePublishedAssets || part.status === "PUBLISHED";
    if (assetsOk) {
      const audioUrl = "audioUrl" in part ? part.audioUrl ?? null : null;
      const musicVideoUrl = "musicVideoUrl" in part ? part.musicVideoUrl ?? null : null;
      const resolved = resolveDevotionEmailMultimedia({
        origin,
        devotionId: input.devotion.id,
        partId: part.id,
        pdfPath: input.devotion.pdfPath,
        audioUrl,
        musicVideoUrl,
        preferHostedAudioRoute: Boolean(audioUrl?.trim()),
      });
      multimedia = {
        listenUrl: resolved.listenUrl ?? null,
        watchUrl: resolved.watchUrl ?? null,
        pdfUrl: resolved.pdfUrl ?? null,
      };
    }
  } else if (
    input.devotion.pdfPath &&
    (!input.requirePublishedAssets || input.devotion.status === "PUBLISHED")
  ) {
    const resolved = resolveDevotionEmailMultimedia({
      origin,
      devotionId: input.devotion.id,
      partId: input.devotion.partId,
      pdfPath: input.devotion.pdfPath,
    });
    multimedia = {
      listenUrl: resolved.listenUrl ?? null,
      watchUrl: resolved.watchUrl ?? null,
      pdfUrl: resolved.pdfUrl ?? null,
    };
  }

  return {
    firstName: OS_EMAIL_PREVIEW_FICTIONAL.firstName,
    partNumber: part?.partNumber ?? input.devotion.part?.partNumber ?? null,
    partTitle: part?.title ?? input.devotion.part?.title ?? null,
    dayNumber: input.devotion.dayNumber,
    title: input.devotion.title,
    lyrics: input.devotion.lyrics,
    thought: input.devotion.thought,
    scripture: input.devotion.scripture,
    reflection: input.devotion.reflection,
    response: input.devotion.response,
    prayer: input.devotion.prayer,
    devotionUrl: `${origin}${devotionPath}`,
    myResponseUrl: `${origin}${devotionPath}#my-response`,
    manageUrl: OS_EMAIL_PREVIEW_FICTIONAL.manageUrl,
    unsubscribeUrl: OS_EMAIL_PREVIEW_FICTIONAL.unsubscribeUrl,
    siteUrl: origin,
    privacyUrl: `${origin}/privacy`,
    mailingAddress: getConfiguredMailingAddress(),
    multimedia,
  };
}
