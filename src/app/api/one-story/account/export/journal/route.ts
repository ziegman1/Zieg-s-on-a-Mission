import { NextResponse } from "next/server";
import { z } from "zod";
import { isOneStoryAccountManagementEnabled } from "@/lib/one-story/account/config";
import {
  exportJournalForReader,
  previewJournalExport,
} from "@/lib/one-story/account/export/service";
import type { JournalExportScope } from "@/lib/one-story/account/export/types";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const scopeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("all") }),
  z.object({ kind: z.literal("part"), partId: z.string().min(1).max(128) }),
  z.object({
    kind: z.literal("dayRange"),
    fromDay: z.number().int().min(1).max(9999),
    toDay: z.number().int().min(1).max(9999),
  }),
  z.object({
    kind: z.literal("dateRange"),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
]);

const previewSchema = z.object({
  scope: scopeSchema,
  order: z.enum(["narrative", "chronological"]).default("narrative"),
});

const exportSchema = previewSchema.extend({
  format: z.enum(["pdf", "markdown", "json"]),
});

function attachmentHeaders(filename: string, mimeType: string): HeadersInit {
  return {
    ...NO_STORE,
    "Content-Type": mimeType,
    "Content-Disposition": `attachment; filename="${filename}"`,
    "X-Content-Type-Options": "nosniff",
  };
}

/** Preview export scope + entry count (JSON). */
export async function GET(req: Request) {
  if (!isOneStoryAccountManagementEnabled() || !isOneStoryReaderAuthEnabled()) {
    return NextResponse.json({ error: "Not available." }, { status: 503, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }

  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") ?? "all";
  let scope: JournalExportScope = { kind: "all" };
  if (kind === "part") {
    const partId = url.searchParams.get("partId")?.trim();
    if (!partId) {
      return NextResponse.json({ error: "Invalid scope." }, { status: 400, headers: NO_STORE });
    }
    scope = { kind: "part", partId };
  } else if (kind === "dayRange") {
    const fromDay = Number(url.searchParams.get("fromDay"));
    const toDay = Number(url.searchParams.get("toDay"));
    if (!Number.isFinite(fromDay) || !Number.isFinite(toDay)) {
      return NextResponse.json({ error: "Invalid scope." }, { status: 400, headers: NO_STORE });
    }
    scope = { kind: "dayRange", fromDay, toDay };
  } else if (kind === "dateRange") {
    const from = url.searchParams.get("from") ?? "";
    const to = url.searchParams.get("to") ?? "";
    scope = { kind: "dateRange", from, to };
  }

  const order =
    url.searchParams.get("order") === "chronological" ? "chronological" : "narrative";

  const preview = await previewJournalExport({
    readerId: reader.id,
    scope,
    order,
    readerSession: reader,
  });
  return NextResponse.json({ preview }, { headers: NO_STORE });
}

/** Generate and stream journal export attachment. */
export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  if (!isOneStoryAccountManagementEnabled() || !isOneStoryReaderAuthEnabled()) {
    return NextResponse.json({ error: "Not available." }, { status: 503, headers: NO_STORE });
  }
  const reader = await getAuthorizedOneStoryReader();
  if (!reader) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }
  const parsed = exportSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const result = await exportJournalForReader({
    readerId: reader.id,
    sessionId: reader.sessionId,
    format: parsed.data.format,
    scope: parsed.data.scope,
    order: parsed.data.order,
    displayName: reader.name,
    email: reader.email,
    readerSession: reader,
  });

  if (!result.ok) {
    const headers: HeadersInit = { ...NO_STORE };
    if (result.retryAfterSec) {
      headers["Retry-After"] = String(result.retryAfterSec);
    }
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status, headers },
    );
  }

  const body =
    typeof result.body === "string" ? result.body : new Uint8Array(result.body);

  const headers = new Headers(attachmentHeaders(result.filename, result.mimeType));
  if (result.fontCoverageWarning) {
    headers.set("X-One-Story-Export-Warning", result.fontCoverageWarning);
  }

  return new NextResponse(body, {
    status: 200,
    headers,
  });
}
