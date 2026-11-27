import { NextResponse } from "next/server";
import { getPartById } from "@/lib/one-story/db";
import { canAccessOneStoryMedia } from "@/lib/one-story/media-access";
import { downloadOneStoryObjectBytes } from "@/lib/one-story/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authorized cover artwork stream.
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
  if (!part?.coverImagePath) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const access = await canAccessOneStoryMedia(part.status);
  if (!access.allowed) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const { bytes, contentType } = await downloadOneStoryObjectBytes(
      part.coverImagePath,
      "image/jpeg",
    );
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType || "image/jpeg",
        "Cache-Control":
          part.status === "PUBLISHED" ? "public, max-age=300" : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[one-story-cover] download failed", {
      partId,
      message: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json({ error: "Cover unavailable" }, { status: 404 });
  }
}
