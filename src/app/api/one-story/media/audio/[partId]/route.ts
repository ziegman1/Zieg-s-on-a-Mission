import { NextResponse } from "next/server";
import { getPartById } from "@/lib/one-story/db";
import { canAccessOneStoryMedia } from "@/lib/one-story/media-access";
import { downloadOneStoryObjectBytes, findOneStoryAudioPath } from "@/lib/one-story/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authorized audio stream for uploaded part music.
 * Supports HTTP Range for seeking. Does not autoplay.
 */
export async function GET(
  req: Request,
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

  const audio = await findOneStoryAudioPath(partId);
  if (!audio) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const { bytes } = await downloadOneStoryObjectBytes(
      audio.path,
      audio.contentType,
    );
    const total = bytes.length;
    // Prefer app-normalized type (audio/mp4 for M4A). Storage object metadata may
    // still say audio/x-m4a, which breaks duration/seeking in some browsers.
    const contentType = audio.contentType || "audio/mp4";
    const cacheControl =
      part.status === "PUBLISHED" ? "public, max-age=300" : "private, no-store";
    const baseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
    };

    const range = req.headers.get("range");
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Number.parseInt(match[2], 10) : total - 1;
        if (
          Number.isFinite(start) &&
          Number.isFinite(end) &&
          start >= 0 &&
          end < total &&
          start <= end
        ) {
          const slice = bytes.subarray(start, end + 1);
          return new NextResponse(new Uint8Array(slice), {
            status: 206,
            headers: {
              ...baseHeaders,
              "Content-Length": String(slice.length),
              "Content-Range": `bytes ${start}-${end}/${total}`,
            },
          });
        }
        return new NextResponse(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${total}`,
          },
        });
      }
    }

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Length": String(total),
      },
    });
  } catch (e) {
    console.error("[one-story-audio] download failed", {
      partId,
      message: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json({ error: "Audio unavailable" }, { status: 404 });
  }
}
