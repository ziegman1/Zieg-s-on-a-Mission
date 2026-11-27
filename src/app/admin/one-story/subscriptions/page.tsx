import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isOneStorySubscriptionsEnabled } from "@/lib/one-story/subscriptions/config";
import {
  deliveryReadinessLabel,
  getSubscriptionAdminSummary,
} from "@/lib/one-story/subscriptions/service";

export const dynamic = "force-dynamic";

/**
 * Restricted operational visibility into ONE STORY subscriptions.
 * Never shows journal content, reading behavior, or personal reflections.
 * Administrators cannot manufacture consent or silently reactivate unsubscribed recipients.
 */
export default async function OneStoryAdminSubscriptionsPage() {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const enabled = isOneStorySubscriptionsEnabled();
  let summary: Awaited<ReturnType<typeof getSubscriptionAdminSummary>> | null = null;
  let loadError: string | null = null;

  if (enabled) {
    try {
      summary = await getSubscriptionAdminSummary();
    } catch (e) {
      loadError = e instanceof Error ? e.message : String(e);
    }
  }

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-brand-primary tracking-wide">
            ONE STORY subscriptions
          </h1>
          <p className="text-zinc-400 text-sm mt-2 max-w-2xl">
            Independent daily-devotional email consent. Not linked to reader accounts, journal
            entries, or ZOAM mailing lists. Delivery scheduler remains separate and disabled.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/one-story/preview/subscribe"
            className="rounded-md border border-amber-600/60 bg-amber-950/30 px-3 py-2 text-sm text-amber-100"
          >
            Preview subscribe
          </Link>
          <Link
            href="/admin/one-story/preview/subscription-management"
            className="rounded-md border border-amber-600/40 px-3 py-2 text-sm text-amber-100/90"
          >
            Preview management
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
            `ONE_STORY_SUBSCRIPTIONS_ENABLED` is off. Production enrollment and delivery stay
            disabled. Use admin previews for fictional data.
          </CardContent>
        </Card>
      ) : null}

      {loadError ? (
        <Card className="border-amber-500/40 bg-amber-950/20">
          <CardContent className="pt-6 text-sm text-amber-100/90">
            Could not load subscriptions (migration may be pending): {loadError}
          </CardContent>
        </Card>
      ) : null}

      {summary ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["Pending", summary.counts.PENDING],
                ["Active", summary.counts.ACTIVE],
                ["Paused", summary.counts.PAUSED],
                ["Unsubscribed", summary.counts.UNSUBSCRIBED],
                ["Suppressed", summary.counts.SUPPRESSED],
                ["Waiting for content", summary.counts.WAITING_FOR_CONTENT],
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
              <CardTitle className="text-cream text-lg">Recent subscriptions</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-zinc-500">
                  <tr>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Next day</th>
                    <th className="py-2 pr-3">Delivery</th>
                    <th className="py-2">Consent</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.rows.map((row) => (
                    <tr key={row.id} className="border-t border-zinc-800 text-zinc-200">
                      <td className="py-2 pr-3 font-mono text-xs">{row.email}</td>
                      <td className="py-2 pr-3">{row.status}</td>
                      <td className="py-2 pr-3">{String(row.nextDayNumber).padStart(3, "0")}</td>
                      <td className="py-2 pr-3">
                        {deliveryReadinessLabel(row.deliveryReadiness)}
                      </td>
                      <td className="py-2 text-zinc-400 text-xs">
                        {row.consentVersion ?? "—"}
                      </td>
                    </tr>
                  ))}
                  {summary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-zinc-500">
                        No subscription rows yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
              <p className="text-zinc-500 text-xs mt-4">
                No bulk promotional sending. No silent reactivation of unsubscribed or suppressed
                addresses. Journal and reading behavior are never shown here.
              </p>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
