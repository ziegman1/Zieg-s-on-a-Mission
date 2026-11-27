import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDevotionById } from "@/lib/one-story/db";
import { downloadOneStoryPdfObject } from "@/lib/one-story/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authorized PDF download.
 * - PUBLISHED + pdfPath → anyone (no account)
 * - DRAFT / ARCHIVED / unpublished → ADMIN or STAFF only
 * Never redirects to a public storage URL.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ devotionId: string }> },
) {
  const { devotionId: rawId } = await context.params;
  const devotionId = decodeURIComponent(rawId || "").trim();
  if (!devotionId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const devotion = await getDevotionById(devotionId).catch(() => null);
  if (!devotion?.pdfPath) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isPublished = devotion.status === "PUBLISHED";
  if (!isPublished) {
    const session = await auth();
    const role = session?.user?.role;
    if (!role || !["ADMIN", "STAFF"].includes(role)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  try {
    const { bytes, contentType } = await downloadOneStoryPdfObject(devotion.pdfPath);
    const filename = `one-story-day-${String(devotion.dayNumber).padStart(3, "0")}.pdf`;
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType || "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": isPublished
          ? "public, max-age=300"
          : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[one-story-pdf] download failed", {
      devotionId,
      message: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json({ error: "PDF unavailable" }, { status: 404 });
  }
}
