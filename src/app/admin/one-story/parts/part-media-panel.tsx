"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  clearPartAudioAction,
  clearPartBookPdfAction,
  clearPartCoverAction,
  savePartMediaMetaAction,
} from "../actions";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";
import type { OneStoryPartRecord } from "@/lib/one-story/types";
import type { BulkPdfMatchRow } from "@/lib/one-story/bulk-pdf-match";
import { OneStoryAudioPlayer } from "@/components/one-story/one-story-audio-player";

type Props = {
  part: OneStoryPartRecord;
  media: OneStoryPartMediaView;
};

function badgeLabel(status: string): string {
  switch (status) {
    case "configured-published":
      return "Published asset";
    case "configured-draft":
      return "Draft-only asset";
    default:
      return "Missing";
  }
}

function badgeClass(status: string): string {
  switch (status) {
    case "configured-published":
      return "border-emerald-700/50 text-emerald-300";
    case "configured-draft":
      return "border-amber-700/50 text-amber-200";
    default:
      return "border-zinc-700 text-zinc-500";
  }
}

export function PartMediaPanel({ part, media }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [coverAlt, setCoverAlt] = useState(media.meta.coverAlt ?? "");
  const [coverAspect, setCoverAspect] = useState(media.coverAspect);
  const [linksText, setLinksText] = useState(
    (media.listeningLinks ?? [])
      .map((l) => `${l.label}|${l.url}`)
      .join("\n"),
  );
  const [bulkFiles, setBulkFiles] = useState<FileList | null>(null);
  const [bulkPreview, setBulkPreview] = useState<{
    rows: BulkPdfMatchRow[];
    matchedCount: number;
    unmatchedCount: number;
    canConfirm: boolean;
  } | null>(null);

  const statusItems = useMemo(
    () => [
      ["Cover", media.statusBadges.cover],
      ["Audio", media.statusBadges.audio],
      ["Video", media.statusBadges.video],
      ["Book PDF", media.statusBadges.book],
    ] as const,
    [media.statusBadges],
  );

  function note(ok: string) {
    setError(null);
    setMessage(ok);
    router.refresh();
  }

  async function upload(kind: "cover" | "audio" | "book", file: File) {
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("partId", part.id);
    const endpoint =
      kind === "cover"
        ? "/api/admin/one-story/upload-cover"
        : kind === "audio"
          ? "/api/admin/one-story/upload-audio"
          : "/api/admin/one-story/upload-book";
    const res = await fetch(endpoint, { method: "POST", body: fd });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Upload failed");
      return;
    }
    note(`${kind === "book" ? "Book PDF" : kind[0].toUpperCase() + kind.slice(1)} uploaded.`);
  }

  async function previewBulk() {
    if (!bulkFiles?.length) {
      setError("Select PDF files first.");
      return;
    }
    setError(null);
    const fd = new FormData();
    fd.append("partId", part.id);
    Array.from(bulkFiles).forEach((f) => fd.append("files", f));
    const res = await fetch("/api/admin/one-story/bulk-pdf/preview", {
      method: "POST",
      body: fd,
    });
    const data = (await res.json()) as {
      error?: string;
      rows?: BulkPdfMatchRow[];
      matchedCount?: number;
      unmatchedCount?: number;
      canConfirm?: boolean;
    };
    if (!res.ok) {
      setError(data.error ?? "Preview failed");
      return;
    }
    setBulkPreview({
      rows: data.rows ?? [],
      matchedCount: data.matchedCount ?? 0,
      unmatchedCount: data.unmatchedCount ?? 0,
      canConfirm: Boolean(data.canConfirm),
    });
    setMessage(
      `Preview ready: ${data.matchedCount ?? 0} matched, ${data.unmatchedCount ?? 0} not ready.`,
    );
  }

  async function commitBulk() {
    if (!bulkFiles?.length || !bulkPreview?.canConfirm) {
      setError("Preview must show all files matched before confirming.");
      return;
    }
    setError(null);
    const fd = new FormData();
    fd.append("partId", part.id);
    fd.append("confirm", "true");
    Array.from(bulkFiles).forEach((f) => fd.append("files", f));
    const res = await fetch("/api/admin/one-story/bulk-pdf/commit", {
      method: "POST",
      body: fd,
    });
    const data = (await res.json()) as { error?: string; count?: number };
    if (!res.ok) {
      setError(data.error ?? "Bulk upload failed");
      return;
    }
    setBulkPreview(null);
    setBulkFiles(null);
    note(`Associated ${data.count ?? 0} daily PDFs.`);
  }

  return (
    <div className="mt-4 space-y-4 rounded-md border border-zinc-800 bg-black/40 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-cream text-sm font-medium">Multimedia</h3>
        <div className="flex flex-wrap gap-1.5">
          {statusItems.map(([label, status]) => (
            <span
              key={label}
              className={`rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${badgeClass(status)}`}
            >
              {label}: {badgeLabel(status)}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="space-y-2">
          <p className="text-zinc-400">Cover artwork</p>
          {media.coverSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={media.coverSrc}
              alt={media.coverAlt}
              className="max-h-40 w-auto rounded border border-zinc-800 object-cover"
            />
          ) : (
            <p className="text-xs text-zinc-600">No cover configured.</p>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload("cover", f);
            }}
          />
          <label className="block space-y-1 text-xs text-zinc-400">
            Alternative text
            <input
              value={coverAlt}
              onChange={(e) => setCoverAlt(e.target.value)}
              className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
              placeholder={`${part.title} cover artwork`}
            />
          </label>
          <label className="block space-y-1 text-xs text-zinc-400">
            Aspect
            <select
              value={coverAspect}
              onChange={(e) =>
                setCoverAspect(e.target.value as typeof coverAspect)
              }
              className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
            >
              <option value="auto">Auto</option>
              <option value="square">Square (music)</option>
              <option value="portrait">Portrait (devotional)</option>
            </select>
          </label>
          {media.hasStoredCover ? (
            <button
              type="button"
              className="text-xs text-amber-200 underline"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await clearPartCoverAction(part.id);
                  if (!res.ok) setError(res.error);
                  else note("Cover removed.");
                })
              }
            >
              Remove cover
            </button>
          ) : null}
        </section>

        <section className="space-y-2">
          <p className="text-zinc-400">Audio</p>
          {media.audioSrc ? (
            <OneStoryAudioPlayer
              src={media.audioSrc}
              title={media.songTitle}
              compact
            />
          ) : (
            <p className="text-xs text-zinc-600">
              No audio file. You can still set an external audio URL in the part form.
            </p>
          )}
          <input
            type="file"
            accept="audio/mpeg,audio/mp3,audio/mp4,audio/m4a,audio/x-m4a,audio/aac,audio/wav,audio/ogg,.mp3,.m4a,.wav,.ogg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload("audio", f);
            }}
          />
          {media.hasStoredAudio ? (
            <button
              type="button"
              className="text-xs text-amber-200 underline"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await clearPartAudioAction(part.id);
                  if (!res.ok) setError(res.error);
                  else note("Uploaded audio removed.");
                })
              }
            >
              Remove uploaded audio
            </button>
          ) : null}
          <label className="block space-y-1 text-xs text-zinc-400">
            Listening platform links (one per line: Label|https://…)
            <textarea
              rows={3}
              value={linksText}
              onChange={(e) => setLinksText(e.target.value)}
              className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 font-mono text-[12px] text-cream"
              placeholder={"Spotify|https://open.spotify.com/…\nApple Music|https://…"}
            />
          </label>
        </section>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          className="rounded border border-zinc-600 px-3 py-1.5 text-cream text-xs"
          onClick={() =>
            start(async () => {
              const listeningLinks = linksText
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line) => {
                  const [label, ...rest] = line.split("|");
                  return { label: label.trim(), url: rest.join("|").trim() };
                })
                .filter((l) => l.label && l.url);
              const res = await savePartMediaMetaAction(part.id, {
                coverAlt: coverAlt.trim() || undefined,
                coverAspect,
                listeningLinks,
              });
              if (!res.ok) setError(res.error);
              else note("Media metadata saved.");
            })
          }
        >
          Save artwork & listening metadata
        </button>
        <a
          href={`/admin/one-story/preview/parts/${part.slug}`}
          className="rounded border border-amber-700/40 px-3 py-1.5 text-xs text-amber-100"
        >
          Authenticated preview
        </a>
      </div>

      <section className="space-y-2 border-t border-zinc-800 pt-3">
        <p className="text-zinc-400">Complete part book PDF</p>
        {media.bookPdfUrl ? (
          <p className="text-xs">
            <a href={media.bookPdfUrl} className="text-brand-primary underline" target="_blank" rel="noreferrer">
              Preview / download book PDF
            </a>
          </p>
        ) : (
          <p className="text-xs text-zinc-600">No book PDF uploaded.</p>
        )}
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload("book", f);
          }}
        />
        {media.hasBookPdf ? (
          <button
            type="button"
            className="text-xs text-amber-200 underline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await clearPartBookPdfAction(part.id);
                if (!res.ok) setError(res.error);
                else note("Book PDF removed.");
              })
            }
          >
            Remove book PDF
          </button>
        ) : null}
      </section>

      <section className="space-y-2 border-t border-zinc-800 pt-3">
        <p className="text-zinc-400">Bulk daily devotion PDFs</p>
        <p className="text-xs text-zinc-500">
          Filenames like <code className="text-zinc-300">day-001.pdf</code> through{" "}
          <code className="text-zinc-300">day-042.pdf</code> are matched to existing days.
          Preview required; confirm before saving associations.
        </p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={(e) => {
            setBulkFiles(e.target.files);
            setBulkPreview(null);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded border border-zinc-600 px-3 py-1.5 text-xs text-cream"
            onClick={() => void previewBulk()}
          >
            Validate & preview matches
          </button>
          <button
            type="button"
            disabled={!bulkPreview?.canConfirm}
            className="rounded bg-brand-primary px-3 py-1.5 text-xs text-cream disabled:opacity-40"
            onClick={() => void commitBulk()}
          >
            Confirm & save associations
          </button>
        </div>
        {bulkPreview ? (
          <ul className="max-h-48 overflow-auto space-y-1 text-xs">
            {bulkPreview.rows.map((row) => (
              <li
                key={row.filename}
                className={
                  row.status === "matched"
                    ? "text-emerald-300"
                    : "text-amber-200"
                }
              >
                {row.filename}
                {row.dayNumber != null ? ` → day ${row.dayNumber}` : ""} — {row.message}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {message ? <p className="text-xs text-emerald-400">{message}</p> : null}
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
    </div>
  );
}
