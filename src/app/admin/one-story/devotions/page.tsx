import Link from "next/link";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { listDevotionsForAdmin, listPartsForAdmin } from "@/lib/one-story/db";
import { BulkPublishControls } from "./bulk-publish-controls";

export const dynamic = "force-dynamic";

const PAGE_SIZE_THRESHOLD = 100;

function parsePage(raw: string | string[] | undefined): number {
  const value = typeof raw === "string" ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(value) && value > 0 ? value : 1;
}

export default async function OneStoryDevotionsListPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = (await searchParams) ?? {};
  const status =
    sp.status === "DRAFT" || sp.status === "PUBLISHED" || sp.status === "ARCHIVED"
      ? sp.status
      : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = parsePage(sp.page);

  let rows: Awaited<ReturnType<typeof listDevotionsForAdmin>> = [];
  let parts: Awaited<ReturnType<typeof listPartsForAdmin>> = [];
  let error: string | null = null;
  try {
    parts = await listPartsForAdmin();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const defaultPartId =
    parts.find((p) => p.partNumber === 1)?.id ?? parts[0]?.id ?? "";
  const rawPartId = typeof sp.partId === "string" ? sp.partId : undefined;
  const showAllParts = rawPartId === "all";
  const partId = showAllParts
    ? undefined
    : rawPartId && rawPartId.length > 0
      ? rawPartId
      : defaultPartId || undefined;
  const partSelectValue = showAllParts ? "all" : partId ?? "all";

  try {
    rows = await listDevotionsForAdmin({ partId, status, q: q || undefined });
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const total = rows.length;
  const publishedCount = rows.filter((r) => r.status === "PUBLISHED").length;
  const draftCount = rows.filter((r) => r.status === "DRAFT").length;
  const usePagination = total > PAGE_SIZE_THRESHOLD;
  const totalPages = usePagination ? Math.max(1, Math.ceil(total / PAGE_SIZE_THRESHOLD)) : 1;
  const currentPage = Math.min(page, totalPages);
  const pageRows = usePagination
    ? rows.slice((currentPage - 1) * PAGE_SIZE_THRESHOLD, currentPage * PAGE_SIZE_THRESHOLD)
    : rows;

  const selectedPart = partId ? parts.find((p) => p.id === partId) : null;

  function hrefFor(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const nextPartId =
      overrides.partId !== undefined
        ? overrides.partId
        : showAllParts
          ? "all"
          : partId ?? "all";
    const nextStatus = overrides.status !== undefined ? overrides.status : status ?? "";
    const nextQ = overrides.q !== undefined ? overrides.q : q;
    const nextPage = overrides.page !== undefined ? overrides.page : String(currentPage);
    if (nextPartId) params.set("partId", nextPartId);
    if (nextStatus) params.set("status", nextStatus);
    if (nextQ) params.set("q", nextQ);
    if (usePagination && nextPage && nextPage !== "1") params.set("page", nextPage);
    const qs = params.toString();
    return qs ? `/admin/one-story/devotions?${qs}` : "/admin/one-story/devotions";
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/one-story" className="text-sm text-zinc-500 hover:text-zinc-300">
            ← ONE STORY
          </Link>
          <h1 className="font-serif text-3xl text-brand-primary tracking-wide mt-2">
            Manage Devotions
          </h1>
          <p className="text-zinc-500 text-sm mt-2 max-w-2xl">
            Locate and edit any devotion by part, day number, title, or publication status. Saving a
            published day updates public content without unpublishing.
          </p>
        </div>
        <Link
          href="/admin/one-story/devotions/new"
          className="rounded-md bg-brand-primary px-3 py-2 text-sm text-cream"
        >
          New devotion
        </Link>
      </div>

      {error ? <p className="text-amber-200 text-sm">{error}</p> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Total", total],
          ["Published", publishedCount],
          ["Draft", draftCount],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-md border border-zinc-800 bg-zinc-900 px-3 py-3"
          >
            <p className="text-xs text-zinc-500">{label}</p>
            <p className="text-2xl text-cream font-serif tabular-nums mt-1">{value}</p>
          </div>
        ))}
      </div>

      {selectedPart ? (
        <p className="text-sm text-zinc-400">
          Showing Part {selectedPart.partNumber}: {selectedPart.title}
          {" · "}
          <Link
            href={hrefFor({ partId: "all" })}
            className="text-brand-primary hover:underline"
          >
            View all parts
          </Link>
        </p>
      ) : (
        <p className="text-sm text-zinc-400">Showing all parts</p>
      )}

      <form className="flex flex-wrap gap-2 text-sm items-end" method="get">
        <label className="space-y-1">
          <span className="block text-xs text-zinc-500">Part</span>
          <select
            name="partId"
            defaultValue={partSelectValue}
            className="rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream min-w-[14rem]"
          >
            <option value="all">All parts</option>
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                Part {p.partNumber}: {p.title}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block text-xs text-zinc-500">Status</span>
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
        </label>
        <label className="space-y-1 flex-1 min-w-[12rem]">
          <span className="block text-xs text-zinc-500">Search day or title</span>
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="e.g. 001 or Beginning"
            className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
          />
        </label>
        <button type="submit" className="rounded border border-zinc-600 px-3 py-1.5 text-cream h-[34px]">
          Apply
        </button>
        {q || status || showAllParts || (rawPartId && rawPartId !== defaultPartId) ? (
          <Link
            href="/admin/one-story/devotions"
            className="rounded border border-zinc-700 px-3 py-1.5 text-zinc-400 h-[34px] inline-flex items-center"
          >
            Reset
          </Link>
        ) : null}
      </form>

      <BulkPublishControls
        draftIds={pageRows.filter((r) => r.status === "DRAFT").map((r) => r.id)}
      />

      {pageRows.length === 0 ? (
        <p className="text-sm text-zinc-500">No devotions match these filters.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-zinc-800">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-900 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-3 py-2 font-normal">Day</th>
                <th className="px-3 py-2 font-normal">Title</th>
                <th className="px-3 py-2 font-normal">Part</th>
                <th className="px-3 py-2 font-normal">Status</th>
                <th className="px-3 py-2 font-normal">Last modified</th>
                <th className="px-3 py-2 font-normal text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((d) => (
                <tr key={d.id} className="border-t border-zinc-800 hover:bg-zinc-900/60">
                  <td className="px-3 py-2 text-cream tabular-nums whitespace-nowrap">
                    {formatDayNumber(d.dayNumber)}
                  </td>
                  <td className="px-3 py-2 text-cream">
                    <Link
                      href={`/admin/one-story/devotions/${d.id}`}
                      className="hover:text-brand-primary"
                    >
                      {d.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-zinc-400 whitespace-nowrap">
                    {d.part ? `Part ${d.part.partNumber}` : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={
                        d.status === "PUBLISHED"
                          ? "text-emerald-400/90"
                          : d.status === "DRAFT"
                            ? "text-amber-200/90"
                            : "text-zinc-500"
                      }
                    >
                      {d.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-zinc-500 whitespace-nowrap">
                    {new Date(d.updatedAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <Link
                      href={`/admin/one-story/devotions/${d.id}`}
                      className="text-brand-primary hover:underline mr-3"
                    >
                      Edit
                    </Link>
                    <Link
                      href={`/admin/one-story/devotions/${d.id}/preview`}
                      className="text-amber-200/90 hover:underline"
                    >
                      Preview
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {usePagination ? (
        <nav className="flex flex-wrap items-center gap-3 text-sm text-zinc-400" aria-label="Pagination">
          <span>
            Page {currentPage} of {totalPages}
          </span>
          {currentPage > 1 ? (
            <Link href={hrefFor({ page: String(currentPage - 1) })} className="text-brand-primary hover:underline">
              Previous
            </Link>
          ) : null}
          {currentPage < totalPages ? (
            <Link href={hrefFor({ page: String(currentPage + 1) })} className="text-brand-primary hover:underline">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
