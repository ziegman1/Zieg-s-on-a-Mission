import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-auth";
import { isTrustedReaderAuthRequest } from "@/lib/one-story/reader-auth/origin";
import { runOneStoryDeliveryBatch } from "@/lib/one-story/delivery/engine";
import { getDeliveryDashboardSnapshot } from "@/lib/one-story/delivery/dashboard";
import {
  seedDeliveryPreviewScenario,
  type DeliveryPreviewScenario,
} from "@/lib/one-story/delivery/preview-seed";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const SCENARIOS = [
  "day001",
  "multi-position",
  "morning-run",
  "duplicate-run",
  "rate-limit",
  "temporary-failure",
  "permanent-bounce",
  "spam-complaint",
  "ambiguous",
  "expired-lease",
  "paused",
  "unsub-during",
  "waiting",
  "new-content",
  "missed-run",
  "dst",
] as const;

const bodySchema = z.object({
  scenario: z.enum(SCENARIOS).optional(),
  /** Second run without re-seed (duplicate scheduler invocation). */
  continueWithoutReseed: z.boolean().optional(),
});

/** Admin-only simulated delivery run — never advances production subscribers. */
export async function POST(req: Request) {
  if (!isTrustedReaderAuthRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: NO_STORE });
  }
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
  }

  let json: unknown = {};
  try {
    json = await req.json();
  } catch {
    /* empty ok */
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const scenario = (parsed.data.scenario ?? "day001") as DeliveryPreviewScenario;
  let seed: ReturnType<typeof seedDeliveryPreviewScenario> = {
    subscriptionIds: [],
    maxPublishedDay: 3,
    note: "",
  };

  if (!parsed.data.continueWithoutReseed) {
    seed = seedDeliveryPreviewScenario(scenario);
  } else {
    // Keep current mock store; still need ids from a light re-seed label
    seed = seedDeliveryPreviewScenario(scenario);
    // For duplicate-run, first call should have already accepted — second call skips.
  }

  // duplicate-run: seed once then run twice inside this request
  if (scenario === "duplicate-run" && !parsed.data.continueWithoutReseed) {
    seed = seedDeliveryPreviewScenario("day001");
    const first = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
    });
    const second = await runOneStoryDeliveryBatch({
      forceMock: true,
      onlySubscriptionIds: seed.subscriptionIds,
    });
    const snapshot = await getDeliveryDashboardSnapshot({
      forceMock: true,
      maxPublishedDay: seed.maxPublishedDay,
    });
    return NextResponse.json(
      {
        ok: true,
        simulated: true,
        note: "Duplicate scheduler invocation: second run must not double-send.",
        result: second,
        firstResult: first,
        snapshot,
      },
      { headers: NO_STORE },
    );
  }

  const result = await runOneStoryDeliveryBatch({
    forceMock: true,
    onlySubscriptionIds: seed.subscriptionIds,
    simulateFailure: seed.simulateFailure,
  });
  const snapshot = await getDeliveryDashboardSnapshot({
    forceMock: true,
    maxPublishedDay: seed.maxPublishedDay,
  });

  return NextResponse.json(
    { ok: true, simulated: true, note: seed.note, result, snapshot },
    { headers: NO_STORE },
  );
}
