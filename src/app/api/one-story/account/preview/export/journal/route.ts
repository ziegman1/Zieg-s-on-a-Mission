import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  ACCOUNT_PREVIEW_CATALOG,
  ACCOUNT_PREVIEW_READER_ID,
  ACCOUNT_PREVIEW_SESSION_ID,
  seedAccountPreviewScenario,
  type AccountPreviewScenario,
} from "@/lib/one-story/account/preview-seed";
import {
  exportJournalForReader,
  previewJournalExport,
} from "@/lib/one-story/account/export/service";
import type { JournalExportScope } from "@/lib/one-story/account/export/types";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { mockGetProfile } from "@/lib/one-story/account/mock-store";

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

const exportSchema = z.object({
  scope: scopeSchema,
  order: z.enum(["narrative", "chronological"]).default("narrative"),
  format: z.enum(["pdf", "markdown", "json"]),
  scenario: z
    .enum(["default", "empty", "large", "export-failure", "expired-session"])
    .optional(),
});

function attachmentHeaders(filename: string, mimeType: string): HeadersInit {
  return {
    ...NO_STORE,
    "Content-Type": mimeType,
    "Content-Disposition": `attachment; filename="${filename}"`,
    "X-Content-Type-Options": "nosniff",
  };
}

export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
  }
  const url = new URL(req.url);
  const scenario = (url.searchParams.get("scenario") ?? "default") as AccountPreviewScenario;
  seedAccountPreviewScenario(
    ["default", "empty", "large", "export-failure", "expired-session"].includes(scenario)
      ? scenario
      : "default",
  );

  const kind = url.searchParams.get("kind") ?? "all";
  let scope: JournalExportScope = { kind: "all" };
  if (kind === "part") {
    scope = {
      kind: "part",
      partId: url.searchParams.get("partId")?.trim() || ACCOUNT_PREVIEW_CATALOG[0]!.partId,
    };
  } else if (kind === "dayRange") {
    scope = {
      kind: "dayRange",
      fromDay: Number(url.searchParams.get("fromDay") ?? 1),
      toDay: Number(url.searchParams.get("toDay") ?? 10),
    };
  } else if (kind === "dateRange") {
    scope = {
      kind: "dateRange",
      from: url.searchParams.get("from") ?? "2020-01-01",
      to: url.searchParams.get("to") ?? "2099-12-31",
    };
  }
  const order =
    url.searchParams.get("order") === "chronological" ? "chronological" : "narrative";

  const preview = await previewJournalExport({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    scope,
    order,
    forceMock: true,
    previewCatalog: ACCOUNT_PREVIEW_CATALOG,
  });
  return NextResponse.json({ preview, simulated: true }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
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

  if (parsed.data.scenario === "export-failure") {
    return NextResponse.json(
      { error: "Simulated export failure.", code: "invalid", simulated: true },
      { status: 500, headers: NO_STORE },
    );
  }

  seedAccountPreviewScenario(parsed.data.scenario ?? "default");
  const profile = mockGetProfile(ACCOUNT_PREVIEW_READER_ID);

  const result = await exportJournalForReader({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    sessionId: ACCOUNT_PREVIEW_SESSION_ID,
    format: parsed.data.format,
    scope: parsed.data.scope,
    order: parsed.data.order,
    displayName: profile?.name ?? null,
    email: profile?.email ?? null,
    forceMock: true,
    skipRateLimit: true,
    previewCatalog: ACCOUNT_PREVIEW_CATALOG,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code, simulated: true },
      { status: result.status, headers: NO_STORE },
    );
  }

  const body =
    typeof result.body === "string" ? result.body : new Uint8Array(result.body);

  return new NextResponse(body, {
    status: 200,
    headers: attachmentHeaders(result.filename, result.mimeType),
  });
}
