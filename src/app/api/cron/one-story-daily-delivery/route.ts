import { authorizeCronRequest } from "@/lib/mission-hub/cron-auth";
import { runOneStoryDeliveryBatch } from "@/lib/one-story/delivery/engine";
import { isOneStoryDailyDeliveryEnabled } from "@/lib/one-story/subscriptions/config";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Protected ONE STORY delivery worker.
 * Fail closed when ONE_STORY_DAILY_DELIVERY_ENABLED is off.
 * Not registered in vercel.json during Phase 5B (do not activate production cron).
 *
 * Recommended future schedule (requires Vercel Pro for sub-daily cron):
 *   every 15 minutes — supports prompt Day 001 after confirm + morning runs.
 * Hobby plan only allows daily cron — document cost before enabling.
 */
export async function GET(request: Request) {
  const auth = authorizeCronRequest(request);
  if (!auth.authorized) {
    const message =
      auth.reason === "missing_config"
        ? "CRON_SECRET is not configured."
        : "Invalid or missing cron authorization.";
    return Response.json({ ok: false, error: message }, { status: 401 });
  }

  if (!isOneStoryDailyDeliveryEnabled()) {
    return Response.json(
      {
        ok: true,
        skipped: true,
        reason: "delivery_disabled",
        message: "ONE_STORY_DAILY_DELIVERY_ENABLED is off — fail closed.",
      },
      { status: 200 },
    );
  }

  try {
    const result = await runOneStoryDeliveryBatch();
    return Response.json(result, { status: 200 });
  } catch (error) {
    console.error("[one-story-daily-delivery] cron failed");
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Delivery cron failed",
      },
      { status: 500 },
    );
  }
}
