import Link from "next/link";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { listDevotionsForAdmin, listPartsForAdmin } from "@/lib/one-story/db";
import { BulkPublishControls } from "./bulk-publish-controls";

export const dynamic = "force-dynamic";

export default async function OneStoryDevotionsListPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = (await searchParams) ?? {};
  const partId = typeof sp.partId === "string" ? sp.partId : undefined;
  const status =
    sp.status === "DRAFT" || sp.status === "PUBLISHED" || sp.status === "ARCHIVED"
      ? sp.status
      : undefined;

  let rows: Awaited<ReturnType<typeof listDevotionsForAdmin>> = [];
  let parts: Awaited<ReturnType<typeof listPartsForAdmin>> = [];
  let error: string | null = null;
  try {
    [rows, parts] = await Promise.all([
      listDevotionsForAdmin({ partId, status }),
      listPartsForAdmin(),
    ]);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/one-story" className="text-sm text-zinc-500 hover:text-zinc-300">
            ← ONE STORY
          </Link>
          <h1 className="font-serif text-3xl text-brand-primary tracking-wide mt-2">Devotions</h1>
        </div>
        <Link
          href="/admin/one-story/devotions/new"
          className="rounded-md bg-brand-primary px-3 py-2 text-sm text-cream"
        >
          New devotion
        </Link>
      </div>

      {error ? <p className="text-amber-200 text-sm">{error}</p> : null}

      <form className="flex flex-wrap gap-2 text-sm">
        <select
          name="partId"
          defaultValue={partId ?? ""}
          className="rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        >
          <option value="">All parts</option>
          {parts.map((p) => (
            <option key={p.id} value={p.id}>
              Part {p.partNumber}: {p.title}
            </option>
          ))}
        </select>
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <button type="submit" className="rounded border border-zinc-600 px-3 py-1.5 text-cream">
          Filter
        </button>
      </form>

      <BulkPublishControls
        draftIds={rows.filter((r) => r.status === "DRAFT").map((r) => r.id)}
      />

      <ul className="space-y-2">
        {rows.map((d) => (
          <li key={d.id}>
            <Link
              href={`/admin/one-story/devotions/${d.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm hover:border-brand-primary/40"
            >
              <span className="text-cream">
                Day {formatDayNumber(d.dayNumber)} — {d.title}
                {d.part ? (
                  <span className="text-zinc-500"> · Part {d.part.partNumber}</span>
                ) : null}
              </span>
              <span className="text-xs text-zinc-500">{d.status}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
