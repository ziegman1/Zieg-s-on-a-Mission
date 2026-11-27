import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isOneStoryDailyDeliveryEnabled } from "@/lib/one-story/subscriptions/config";
import { getDeliveryDashboardSnapshot } from "@/lib/one-story/delivery/dashboard";

export const dynamic = "force-dynamic";

/**
 * Restricted ONE STORY daily delivery operations.
 * Distinguishes provider-accepted messages from confirmed deliveries.
 * No journal content, bookmarks, or private reading activity.
 */
export default async function OneStoryAdminDeliveryPage() {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const enabled = isOneStoryDailyDeliveryEnabled();
  let snapshot: Awaited<ReturnType<typeof getDeliveryDashboardSnapshot>> | null = null;
  let loadError: string | null = null;

  if (enabled) {
    try {
      snapshot = await getDeliveryDashboardSnapshot();
    } catch (e) {
      loadError = e instanceof Error ? e.message : String(e);
    }
  }

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-brand-primary tracking-wide">
            ONE STORY daily delivery
          </h1>
          <p className="text-zinc-400 text-sm mt-2 max-w-2xl">
            Sequential email delivery engine. Cursor advances on provider acceptance only — not
            inbox confirmation. Scheduler is not activated in production for this phase.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/one-story/preview/delivery"
            className="rounded-md border border-amber-600/60 bg-amber-950/30 px-3 py-2 text-sm text-amber-100"
          >
            Preview delivery
          </Link>
          <Link
            href="/admin/one-story/subscriptions"
            className="rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
          >
            Subscriptions
          </Link>
          <Link
            href="/admin/one-story"
            className="rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
          >
            ← ONE STORY admin
          </Link>
        </div>
      </div>

      {!enabled ? (
        <Card className="border-zinc-800 bg-zinc-900">
          <CardContent className="pt-6 text-sm text-zinc-300">
            `ONE_STORY_DAILY_DELIVERY_ENABLED` is off. Production delivery fails closed. Use the
            admin preview for fictional simulated runs (no real email, no shared DB writes).
          </CardContent>
        </Card>
      ) : null}

      {loadError ? (
        <Card className="border-amber-500/40 bg-amber-950/20">
          <CardContent className="pt-6 text-sm text-amber-100/90">
            Could not load delivery stats (migration may be pending): {loadError}
          </CardContent>
        </Card>
      ) : null}

      {snapshot ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["Active subscribers", snapshot.activeSubscribers],
                ["Pending confirmations", snapshot.pendingConfirmations],
                ["Paused", snapshot.paused],
                ["Suppressed", snapshot.suppressed],
                ["Waiting for content", snapshot.waitingForContent],
                ["Eligible now", snapshot.eligibleNow],
                ["Accepted today (provider)", snapshot.acceptedToday],
                ["Confirmed delivered today", snapshot.deliveredToday],
                ["Retryable failures", snapshot.retryableFailures],
                ["Permanent failures", snapshot.permanentFailures],
                ["Ambiguous outcomes", snapshot.ambiguous],
                ["Processing backlog", snapshot.backlog],
              ] as const
            ).map(([label, value]) => (
              <Card key={label} className="border-zinc-800 bg-zinc-900">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-zinc-400 font-normal">{label}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl text-cream">{value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-zinc-800 bg-zinc-900">
            <CardHeader>
              <CardTitle className="text-cream text-lg">Scheduler</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-zinc-300 space-y-2">
              <p>
                Next scheduled eligibility:{" "}
                <span className="text-cream">{snapshot.nextScheduledAt ?? "—"}</span>
              </p>
              <p>
                Last run:{" "}
                {snapshot.lastRun
                  ? `${snapshot.lastRun.startedAt} · success=${String(snapshot.lastRun.success)} · ${snapshot.lastRun.durationMs ?? "—"}ms · accepted ${snapshot.lastRun.accepted} · failed ${snapshot.lastRun.failed}`
                  : "—"}
              </p>
              <p>
                Last successful run:{" "}
                <span className="text-cream">{snapshot.lastSuccessfulRunAt ?? "—"}</span>
              </p>
              <p className="text-zinc-500 text-xs">
                No unrestricted bulk-send. Manual retries (when added) must respect consent,
                suppression, publication eligibility, daily limits, and idempotency.
              </p>
            </CardContent>
          </Card>

          <Card className="border-zinc-800 bg-zinc-900">
            <CardHeader>
              <CardTitle className="text-cream text-lg">Delivery position distribution</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-zinc-300">
              {snapshot.positionDistribution.length === 0 ? (
                <p className="text-zinc-500">No active positions.</p>
              ) : (
                <ul className="space-y-1">
                  {snapshot.positionDistribution.map((p) => (
                    <li key={p.dayNumber}>
                      Next day {String(p.dayNumber).padStart(3, "0")}: {p.count}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="border-zinc-800 bg-zinc-900">
            <CardHeader>
              <CardTitle className="text-cream text-lg">Recent delivery ledger</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-zinc-500">
                  <tr>
                    <th className="py-2 pr-3">Day</th>
                    <th className="py-2 pr-3">State</th>
                    <th className="py-2 pr-3">Eastern date</th>
                    <th className="py-2 pr-3">Attempts</th>
                    <th className="py-2">Failure</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.recent.map((row) => (
                    <tr key={row.id} className="border-t border-zinc-800 text-zinc-200">
                      <td className="py-2 pr-3">{String(row.dayNumber).padStart(3, "0")}</td>
                      <td className="py-2 pr-3">{row.state}</td>
                      <td className="py-2 pr-3">{row.intendedEasternDate}</td>
                      <td className="py-2 pr-3">{row.attemptCount}</td>
                      <td className="py-2 text-zinc-400 text-xs">
                        {row.failureCategory ?? "—"}
                      </td>
                    </tr>
                  ))}
                  {snapshot.recent.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-zinc-500">
                        No delivery rows yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
