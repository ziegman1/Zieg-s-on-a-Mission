import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartById, updatePart } from "@/lib/one-story/db";
import {
  ONE_STORY_COVER_MAX_BYTES,
  oneStoryCoverMediaPath,
  removeOneStoryStorageObject,
  uploadOneStoryCoverBytes,
} from "@/lib/one-story/storage";
import { getSupabaseStorageConfigProblems } from "@/lib/supabase/config-env";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.role || !["ADMIN", "STAFF"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (getSupabaseStorageConfigProblems().length > 0) {
    return NextResponse.json({ error: "Supabase storage is not configured." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  const partId = String(formData.get("partId") ?? "").trim();
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (!partId) {
    return NextResponse.json({ error: "partId is required" }, { status: 400 });
  }
  if (file.size < 1 || file.size > ONE_STORY_COVER_MAX_BYTES) {
    return NextResponse.json({ error: "Cover must be between 1 byte and 8 MB." }, { status: 400 });
  }

  const part = await getPartById(partId);
  if (!part) {
    return NextResponse.json({ error: "Part not found" }, { status: 404 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { path } = await uploadOneStoryCoverBytes(buffer, partId, file.type);
    if (part.coverImagePath && part.coverImagePath !== path) {
      await removeOneStoryStorageObject(part.coverImagePath);
    }
    const url = oneStoryCoverMediaPath(partId);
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
        coverImagePath: path,
        coverImageUrl: url,
      },
      "draft",
    );
    return NextResponse.json({ path, url, storage: "supabase" });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Upload failed" },
      { status: 500 },
    );
  }
}
