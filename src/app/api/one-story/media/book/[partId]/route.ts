import { NextResponse } from "next/server";
import { getPartById } from "@/lib/one-story/db";
import { canAccessOneStoryMedia } from "@/lib/one-story/media-access";
import {
  downloadOneStoryObjectBytes,
  findOneStoryBookPdfPath,
} from "@/lib/one-story/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authorized complete-part book PDF download.
 * Published parts: public. Draft/archived: ADMIN/STAFF only.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ partId: string }> },
) {
  const { partId: rawId } = await context.params;
  const partId = decodeURIComponent(rawId || "").trim();
  if (!partId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const part = await getPartById(partId).catch(() => null);
  if (!part) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const access = await canAccessOneStoryMedia(part.status);
  if (!access.allowed) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const path = await findOneStoryBookPdfPath(partId);
  if (!path) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const { bytes, contentType } = await downloadOneStoryObjectBytes(path, "application/pdf");
    const filename = `one-story-part-${String(part.partNumber).padStart(2, "0")}-book.pdf`;
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType || "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control":
          part.status === "PUBLISHED" ? "public, max-age=300" : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[one-story-book] download failed", {
      partId,
      message: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json({ error: "Book PDF unavailable" }, { status: 404 });
  }
}
