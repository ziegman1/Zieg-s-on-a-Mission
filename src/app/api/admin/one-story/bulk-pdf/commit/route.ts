import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartById, listDevotionsForAdmin, setDevotionPdf } from "@/lib/one-story/db";
import { matchBulkPdfFilenames } from "@/lib/one-story/bulk-pdf-match";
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
    return NextResponse.json({ error: "Supabase storage is not configured." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const partId = String(formData.get("partId") ?? "").trim();
  const confirmed = String(formData.get("confirm") ?? "") === "true";
  if (!partId) {
    return NextResponse.json({ error: "partId is required" }, { status: 400 });
  }
  if (!confirmed) {
    return NextResponse.json(
      { error: "Explicit confirmation is required (confirm=true)." },
      { status: 400 },
    );
  }

  const part = await getPartById(partId);
  if (!part) {
    return NextResponse.json({ error: "Part not found" }, { status: 404 });
  }

  const files = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: "No files provided" }, { status: 400 });
  }

  const devotionals = await listDevotionsForAdmin({ partId });
  const match = matchBulkPdfFilenames(
    files.map((f) => ({ name: f.name, size: f.size })),
    devotionals.map((d) => ({
      id: d.id,
      dayNumber: d.dayNumber,
      title: d.title,
      pdfPath: d.pdfPath,
    })),
  );

  if (!match.canConfirm) {
    return NextResponse.json(
      {
        error: "All files must match exactly one devotion before committing.",
        ...match,
      },
      { status: 400 },
    );
  }

  const byName = new Map(files.map((f) => [f.name, f]));
  const uploaded: Array<{ devotionId: string; dayNumber: number; path: string; url: string }> =
    [];

  try {
    for (const row of match.rows) {
      if (row.status !== "matched" || !row.devotionId || row.dayNumber == null) continue;
      const file = byName.get(row.filename);
      if (!file) {
        throw new Error(`Missing file for ${row.filename}`);
      }
      if (file.size < 1 || file.size > ONE_STORY_PDF_MAX_BYTES) {
        throw new Error(`${file.name} exceeds size limits.`);
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      if (!isPdfMagic(buffer)) {
        throw new Error(`${file.name} is not a valid PDF.`);
      }
      const existing = devotionals.find((d) => d.id === row.devotionId);
      const { url, path } = await uploadOneStoryPdf(buffer, row.devotionId);
      if (existing?.pdfPath && existing.pdfPath !== path) {
        await removeOneStoryStorageObject(existing.pdfPath);
      }
      await setDevotionPdf(row.devotionId, { url, path });
      uploaded.push({
        devotionId: row.devotionId,
        dayNumber: row.dayNumber,
        path,
        url,
      });
    }
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Bulk upload failed",
        uploaded,
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, uploaded, count: uploaded.length });
}
