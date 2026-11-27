import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartById, listDevotionsForAdmin } from "@/lib/one-story/db";
import { matchBulkPdfFilenames } from "@/lib/one-story/bulk-pdf-match";
import { ONE_STORY_PDF_MAX_BYTES } from "@/lib/one-story/storage-paths";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.role || !["ADMIN", "STAFF"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const partId = String(formData.get("partId") ?? "").trim();
  if (!partId) {
    return NextResponse.json({ error: "partId is required" }, { status: 400 });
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

  for (const file of files) {
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return NextResponse.json(
        { error: `${file.name} is not a PDF.` },
        { status: 400 },
      );
    }
    if (file.size < 1 || file.size > ONE_STORY_PDF_MAX_BYTES) {
      return NextResponse.json(
        { error: `${file.name} must be between 1 byte and 20 MB.` },
        { status: 400 },
      );
    }
  }

  const devotionals = await listDevotionsForAdmin({ partId });
  const result = matchBulkPdfFilenames(
    files.map((f) => ({ name: f.name, size: f.size })),
    devotionals.map((d) => ({
      id: d.id,
      dayNumber: d.dayNumber,
      title: d.title,
      pdfPath: d.pdfPath,
    })),
  );

  return NextResponse.json({
    partId,
    partTitle: part.title,
    ...result,
  });
}
