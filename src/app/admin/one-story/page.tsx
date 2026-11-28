import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { getOneStoryDashboardStats } from "@/lib/one-story/db";

export const dynamic = "force-dynamic";

export default async function OneStoryAdminDashboard() {
  let stats;
  let loadError: string | null = null;
  try {
    stats = await getOneStoryDashboardStats();
  } catch (e) {
    loadError = e instanceof Error ? e.message : String(e);
    stats = null;
  }

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-brand-primary tracking-wide">ONE STORY</h1>
          <p className="text-zinc-400 text-sm mt-2 max-w-2xl">
            Devotional content platform — parts, sequential days, multimedia, downloadable
            publications, import, and public pages. Reader accounts arrive in a later phase.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/one-story/preview"
            className="rounded-md border border-amber-600/60 bg-amber-950/30 px-3 py-2 text-sm text-amber-100"
          >
            Preview publication
          </Link>
          <Link
            href="/admin/one-story/preview/journey"
            className="rounded-md border border-amber-600/40 px-3 py-2 text-sm text-amber-100/90"
          >
            Preview My Journey
          </Link>
          <Link
            href="/admin/one-story/preview/subscribe"
            className="rounded-md border border-amber-600/40 px-3 py-2 text-sm text-amber-100/90"
          >
            Preview subscribe
          </Link>
          <Link
            href="/admin/one-story/subscriptions"
            className="rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
          >
            Subscriptions
          </Link>
          <Link
            href="/admin/one-story/delivery"
            className="rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
          >
            Daily delivery
          </Link>
          <Link
            href="/admin/one-story/preview/delivery"
            className="rounded-md border border-amber-600/40 px-3 py-2 text-sm text-amber-100/90"
          >
            Preview delivery
          </Link>
          <Link
            href="/admin/one-story/preview/email"
            className="rounded-md border border-amber-600/40 px-3 py-2 text-sm text-amber-100/90"
          >
            Preview email design
          </Link>
          <Link
            href="/admin/one-story/preview/explore"
            className="rounded-md border border-amber-600/40 px-3 py-2 text-sm text-amber-100/90"
          >
            Preview Explore the Story
          </Link>
          <Link
            href="/admin/one-story/devotions"
            className="rounded-md bg-brand-primary px-3 py-2 text-sm text-cream"
          >
            Manage Devotions
          </Link>
          <Link
            href="/admin/one-story/devotions/new"
            className="rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
          >
            New devotion
          </Link>
          <Link
            href="/admin/one-story/import"
            className="rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
          >
            Import Markdown
          </Link>
          <Link
            href="/admin/one-story/parts"
            className="rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
          >
            Manage parts
          </Link>
        </div>
      </div>

      {loadError ? (
        <Card className="border-amber-500/40 bg-amber-950/20">
          <CardContent className="pt-6 text-sm text-amber-100/90">
            Could not load stats (run the ONE STORY migration locally if tables are missing):{" "}
            {loadError}
          </CardContent>
        </Card>
      ) : null}

      {stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Parts", stats.totalParts, `${stats.publishedParts} published`],
              ["Devotions", stats.totalDevotions, `${stats.publishedDevotions} published`],
              ["Drafts", stats.draftDevotions, `Next day: ${formatDayNumber(stats.nextDayNumber)}`],
            ].map(([label, value, note]) => (
              <Card key={String(label)} className="border-zinc-800 bg-zinc-900">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-zinc-400 font-normal">{label}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl text-cream font-serif tabular-nums">{value}</p>
                  <p className="text-xs text-zinc-500 mt-1">{note}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-zinc-800 bg-zinc-900">
            <CardHeader>
              <CardTitle className="text-cream text-base">Recently edited</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {stats.recentlyEdited.length === 0 ? (
                <p className="text-sm text-zinc-500">No devotions yet.</p>
              ) : (
                stats.recentlyEdited.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-800 px-3 py-2 text-sm"
                  >
                    <Link
                      href={`/admin/one-story/devotions/${d.id}`}
                      className="text-cream hover:text-brand-primary"
                    >
                      Day {formatDayNumber(d.dayNumber)} — {d.title}
                    </Link>
                    <span className="flex items-center gap-3 text-xs text-zinc-500">
                      <span>{d.status}</span>
                      <Link
                        href={`/admin/one-story/preview/day/${formatDayNumber(d.dayNumber)}`}
                        className="text-amber-200/90 hover:underline"
                      >
                        Preview
                      </Link>
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      <p className="text-sm text-zinc-500">
        <Link href="/admin/one-story/devotions" className="text-brand-primary hover:underline">
          Manage Devotions
        </Link>
        {" · "}
        <Link href="/admin/one-story/preview" className="text-amber-200/90 hover:underline">
          Draft publication preview
        </Link>
        {" · "}
        <Link href="/one-story" className="text-brand-primary hover:underline" target="_blank">
          Public landing
        </Link>
      </p>
    </div>
  );
}
