import Link from "next/link";
import { listPartsForAdmin } from "@/lib/one-story/db";
import { resolveOneStoryPartMedia } from "@/lib/one-story/part-media";
import { MarkdownExportButton } from "../markdown-export-button";
import { PartEditorForm } from "./part-editor-form";
import { PartMediaPanel } from "./part-media-panel";

export const dynamic = "force-dynamic";

export default async function OneStoryPartsAdminPage() {
  let parts: Awaited<ReturnType<typeof listPartsForAdmin>> = [];
  let error: string | null = null;
  try {
    parts = await listPartsForAdmin();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const mediaEntries = await Promise.all(
    parts.map(async (p) => [p.id, await resolveOneStoryPartMedia(p)] as const),
  );
  const mediaById = Object.fromEntries(mediaEntries);

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <Link href="/admin/one-story" className="text-sm text-zinc-500 hover:text-zinc-300">
          ← ONE STORY
        </Link>
        <h1 className="font-serif text-3xl text-brand-primary tracking-wide mt-2">Parts</h1>
        <p className="text-zinc-500 text-sm mt-2">
          Manage part copy, music, artwork, and downloadable publications. Uploads stay private
          until the part (or devotion) is published.
        </p>
      </div>

      {error ? <p className="text-amber-200 text-sm">{error}</p> : null}

      <section className="space-y-3">
        <h2 className="text-cream text-lg">Existing parts</h2>
        {parts.length === 0 ? (
          <p className="text-zinc-500 text-sm">No parts yet.</p>
        ) : (
          <ul className="space-y-2">
            {parts.map((p) => (
              <li
                key={p.id}
                className="rounded-md border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-cream">
                    Part {p.partNumber}: {p.title}{" "}
                    <span className="text-zinc-500">({p.status})</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-zinc-500">{p.devotionCount ?? 0} devotions</span>
                    <Link
                      href={`/admin/one-story/devotions?partId=${encodeURIComponent(p.id)}`}
                      className="text-xs text-brand-primary underline"
                    >
                      Manage Devotions
                    </Link>
                    <Link
                      href={`/admin/one-story/preview/parts/${p.slug}`}
                      className="text-xs text-amber-200/90 underline"
                    >
                      Preview part
                    </Link>
                    <MarkdownExportButton
                      kind="part"
                      id={p.id}
                      filename={`one-story-part-${String(p.partNumber).padStart(2, "0")}-${p.slug}.md`}
                    />
                  </div>
                </div>
                <PartEditorForm key={`edit-${p.id}`} part={p} />
                <PartMediaPanel part={p} media={mediaById[p.id]} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-md border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="text-cream text-lg mb-3">Create part</h2>
        <p className="text-xs text-zinc-500 mb-3">
          Save a draft first, then upload cover, audio, and PDFs from the multimedia panel.
        </p>
        <PartEditorForm part={null} />
      </section>
    </div>
  );
}
