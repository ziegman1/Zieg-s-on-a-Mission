"use server";

import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  bulkPublishConsecutiveDevotions,
  createDevotion,
  createPart,
  getDevotionById,
  listDevotionsForAdmin,
  setDevotionPdf,
  updateDevotion,
  updatePart,
} from "@/lib/one-story/db";
import { commitOneStoryImport } from "@/lib/one-story/import-commit";
import { mapOneStoryImportError } from "@/lib/one-story/import-commit-plan";
import { parseOneStoryMarkdown, partExportMarkdown, devotionToMarkdown } from "@/lib/one-story/import-parse";
import { removeOneStoryStorageObject } from "@/lib/one-story/storage";
import type { OneStoryDevotionInput, OneStoryPartInput } from "@/lib/one-story/types";

async function requireAdmin() {
  const session = await requireAdminSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}

function revalidateOneStory() {
  revalidatePath("/admin/one-story");
  revalidatePath("/admin/one-story/parts");
  revalidatePath("/admin/one-story/devotions");
  revalidatePath("/one-story");
  // Standalone publication host uses short paths.
  revalidatePath("/");
  revalidatePath("/explore");
  revalidatePath("/sitemap.xml");
}

export async function savePartAction(
  id: string | null,
  input: OneStoryPartInput,
  intent: "draft" | "publish" | "unpublish",
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    await requireAdmin();
    const row = id
      ? await updatePart(id, input, intent)
      : await createPart(input, intent === "publish" ? "publish" : "draft");
    revalidateOneStory();
    revalidatePath(`/one-story/parts/${row.slug}`);
    return { ok: true, id: row.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function saveDevotionAction(
  id: string | null,
  input: OneStoryDevotionInput,
  intent: "draft" | "publish" | "unpublish",
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    await requireAdmin();
    const row = id
      ? await updateDevotion(id, input, intent)
      : await createDevotion(input, intent === "publish" ? "publish" : "draft");
    revalidateOneStory();
    revalidatePath(`/admin/one-story/devotions/${row.id}`);
    const dayPad = String(row.dayNumber).padStart(3, "0");
    revalidatePath(`/one-story/day/${dayPad}`);
    revalidatePath(`/day/${dayPad}`);
    if (row.part?.slug) {
      revalidatePath(`/one-story/parts/${row.part.slug}`);
      revalidatePath(`/parts/${row.part.slug}`);
    }
    return { ok: true, id: row.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function bulkPublishAction(ids: string[]) {
  try {
    await requireAdmin();
    const result = await bulkPublishConsecutiveDevotions(ids);
    revalidateOneStory();
    return { ok: true as const, ...result };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function parseImportAction(markdown: string) {
  await requireAdmin();
  return parseOneStoryMarkdown(markdown);
}

export async function commitImportAction(
  markdown: string,
  options: {
    partId: string | null;
    createPartFromHint: boolean;
    publishAfterImport: boolean;
    allowUnrecognized: boolean;
    skipDayNumbers: number[];
  },
) {
  try {
    await requireAdmin();
    const parsed = parseOneStoryMarkdown(markdown);
    const result = await commitOneStoryImport(parsed, options);
    revalidateOneStory();
    return { ok: true as const, ...result };
  } catch (e) {
    return { ok: false as const, error: mapOneStoryImportError(e) };
  }
}

export async function exportDevotionMarkdownAction(id: string) {
  await requireAdmin();
  const d = await getDevotionById(id);
  if (!d) throw new Error("Not found");
  return devotionToMarkdown(d);
}

export async function exportPartMarkdownAction(partId: string) {
  await requireAdmin();
  const { getPartById } = await import("@/lib/one-story/db");
  const part = await getPartById(partId);
  if (!part) throw new Error("Part not found");
  const devotions = await listDevotionsForAdmin({ partId });
  return partExportMarkdown(part, devotions);
}

export async function clearDevotionPdfAction(id: string) {
  try {
    await requireAdmin();
    const existing = await getDevotionById(id);
    if (!existing) return { ok: false as const, error: "Not found" };
    await removeOneStoryStorageObject(existing.pdfPath);
    await setDevotionPdf(id, { url: null, path: null });
    revalidateOneStory();
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function savePartMediaMetaAction(
  partId: string,
  meta: {
    coverAlt?: string;
    coverAspect?: "square" | "portrait" | "auto";
    listeningLinks?: Array<{ label: string; url: string }>;
  },
) {
  try {
    await requireAdmin();
    const { getPartById } = await import("@/lib/one-story/db");
    const { mergeOneStoryPartMediaMeta } = await import("@/lib/one-story/storage");
    const { isSafeHttpUrl } = await import("@/lib/one-story/sanitize");
    const part = await getPartById(partId);
    if (!part) return { ok: false as const, error: "Part not found" };

    const listeningLinks = (meta.listeningLinks ?? []).filter((l) => {
      if (!l.label?.trim() || !l.url?.trim()) return false;
      return isSafeHttpUrl(l.url.trim());
    });

    await mergeOneStoryPartMediaMeta(partId, {
      coverAlt: meta.coverAlt?.trim() || undefined,
      coverAspect: meta.coverAspect,
      listeningLinks,
    });
    revalidateOneStory();
    revalidatePath(`/admin/one-story/preview/parts/${part.slug}`);
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function clearPartCoverAction(partId: string) {
  try {
    await requireAdmin();
    const { getPartById, updatePart } = await import("@/lib/one-story/db");
    const part = await getPartById(partId);
    if (!part) return { ok: false as const, error: "Part not found" };
    await removeOneStoryStorageObject(part.coverImagePath);
    await updatePart(
      partId,
      {
        partNumber: part.partNumber,
        title: part.title,
        slug: part.slug,
        description: part.description,
        introduction: part.introduction,
        songTitle: part.songTitle,
        audioUrl: part.audioUrl,
        musicVideoUrl: part.musicVideoUrl,
        sortOrder: part.sortOrder,
        coverImagePath: null,
        coverImageUrl: null,
      },
      "draft",
    );
    revalidateOneStory();
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function clearPartAudioAction(partId: string) {
  try {
    await requireAdmin();
    const { getPartById, updatePart } = await import("@/lib/one-story/db");
    const {
      findOneStoryAudioPath,
      mergeOneStoryPartMediaMeta,
      removeOneStoryStorageObject,
    } = await import("@/lib/one-story/storage");
    const part = await getPartById(partId);
    if (!part) return { ok: false as const, error: "Part not found" };
    const audio = await findOneStoryAudioPath(partId);
    if (audio) await removeOneStoryStorageObject(audio.path);
    await mergeOneStoryPartMediaMeta(partId, {
      audioExt: undefined,
      audioContentType: undefined,
    });
    const nextAudioUrl = part.audioUrl?.startsWith("/api/one-story/media/audio/")
      ? null
      : part.audioUrl;
    await updatePart(
      partId,
      {
        partNumber: part.partNumber,
        title: part.title,
        slug: part.slug,
        description: part.description,
        introduction: part.introduction,
        songTitle: part.songTitle,
        musicVideoUrl: part.musicVideoUrl,
        sortOrder: part.sortOrder,
        coverImageUrl: part.coverImageUrl,
        coverImagePath: part.coverImagePath,
        audioUrl: nextAudioUrl,
      },
      "draft",
    );
    revalidateOneStory();
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function clearPartBookPdfAction(partId: string) {
  try {
    await requireAdmin();
    const { getPartById } = await import("@/lib/one-story/db");
    const {
      findOneStoryBookPdfPath,
      removeOneStoryStorageObject,
    } = await import("@/lib/one-story/storage");
    const part = await getPartById(partId);
    if (!part) return { ok: false as const, error: "Part not found" };
    const path = await findOneStoryBookPdfPath(partId);
    if (path) await removeOneStoryStorageObject(path);
    revalidateOneStory();
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}
