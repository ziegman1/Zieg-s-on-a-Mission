import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDevotionById, setDevotionPdf } from "@/lib/one-story/db";
import {
  ONE_STORY_PDF_MAX_BYTES,
  isPdfMagic,
  removeOneStoryStorageObject,
  uploadOneStoryPdf,
} from "@/lib/one-story/storage";
import { getSupabaseStorageConfigProblems } from "@/lib/supabase/config-env";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.role || !["ADMIN", "STAFF"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (getSupabaseStorageConfigProblems().length > 0) {
    return NextResponse.json(
      { error: "Supabase storage is not configured." },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  const devotionId = String(formData.get("devotionId") ?? "").trim();
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (!devotionId) {
    return NextResponse.json({ error: "devotionId is required" }, { status: 400 });
  }

  const existing = await getDevotionById(devotionId);
  if (!existing) {
    return NextResponse.json({ error: "Devotion not found" }, { status: 404 });
  }

  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) {
    return NextResponse.json({ error: "Use a PDF file." }, { status: 400 });
  }
  if (file.size > ONE_STORY_PDF_MAX_BYTES || file.size < 1) {
    return NextResponse.json({ error: "PDF must be between 1 byte and 20 MB." }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!isPdfMagic(buffer)) {
      return NextResponse.json(
        { error: "File is not a valid PDF (missing %PDF- signature)." },
        { status: 400 },
      );
    }
    const { url, path } = await uploadOneStoryPdf(buffer, devotionId);
    if (existing.pdfPath && existing.pdfPath !== path) {
      await removeOneStoryStorageObject(existing.pdfPath);
    }
    await setDevotionPdf(devotionId, { url, path });
    return NextResponse.json({ url, path, storage: "supabase" });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Upload failed" },
      { status: 500 },
    );
  }
}
