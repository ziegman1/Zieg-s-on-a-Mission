"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { clearDevotionPdfAction, saveDevotionAction } from "../actions";
import { MarkdownExportButton } from "../markdown-export-button";
import type { OneStoryDevotionRecord, OneStoryPartRecord } from "@/lib/one-story/types";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { oneStoryPdfDownloadPath } from "@/lib/one-story/storage-paths";

type Props = {
  devotion: OneStoryDevotionRecord | null;
  parts: OneStoryPartRecord[];
  nextDayNumber: number;
  prevDevotionId?: string | null;
  nextDevotionId?: string | null;
  listHref?: string;
};

export function DevotionEditorForm({
  devotion,
  parts,
  nextDayNumber,
  prevDevotionId = null,
  nextDevotionId = null,
  listHref = "/admin/one-story/devotions",
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState(
    devotion?.pdfPath
      ? oneStoryPdfDownloadPath(devotion.id)
      : devotion?.pdfUrl ?? "",
  );
  const [pdfPath, setPdfPath] = useState(devotion?.pdfPath ?? "");
  const [scriptureJson, setScriptureJson] = useState(
    JSON.stringify(
      devotion?.scripture?.length
        ? devotion.scripture
        : [{ reference: "", text: "", order: 1 }],
      null,
      2,
    ),
  );

  const isPublished = devotion?.status === "PUBLISHED";
  const locked = Boolean(devotion && (devotion.status === "PUBLISHED" || devotion.publishedAt));

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function confirmLeave(): boolean {
    if (!dirty) return true;
    return window.confirm("You have unsaved changes. Leave this page without saving?");
  }

  function navigate(href: string) {
    if (!confirmLeave()) return;
    router.push(href);
  }

  function readForm(form: HTMLFormElement) {
    const fd = new FormData(form);
    let scripture;
    try {
      scripture = JSON.parse(scriptureJson) as OneStoryDevotionRecord["scripture"];
    } catch {
      throw new Error("Scripture JSON is invalid.");
    }
    return {
      partId: String(fd.get("partId") ?? ""),
      dayNumber: Number(fd.get("dayNumber")),
      title: String(fd.get("title") ?? ""),
      slug: String(fd.get("slug") ?? "") || undefined,
      lyrics: String(fd.get("lyrics") ?? ""),
      thought: String(fd.get("thought") ?? ""),
      scripture,
      reflection: String(fd.get("reflection") ?? ""),
      response: String(fd.get("response") ?? ""),
      prayer: String(fd.get("prayer") ?? ""),
      pdfUrl: pdfUrl || null,
      pdfPath: pdfPath || null,
    };
  }

  function submit(intent: "draft" | "publish" | "unpublish") {
    setMessage(null);
    setError(null);
    const form = document.getElementById("devotion-editor") as HTMLFormElement | null;
    if (!form) return;
    start(async () => {
      try {
        const input = readForm(form);
        const result = await saveDevotionAction(devotion?.id ?? null, input, intent);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setDirty(false);
        if (intent === "publish") setMessage("Published.");
        else if (intent === "unpublish") setMessage("Unpublished.");
        else if (isPublished) setMessage("Published content updated.");
        else setMessage("Draft saved.");
        if (!devotion) router.push(`/admin/one-story/devotions/${result.id}`);
        else router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    });
  }

  async function uploadPdf(file: File) {
    if (!devotion?.id) {
      setError("Save the devotion as a draft before uploading a PDF.");
      return;
    }
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("devotionId", devotion.id);
    const res = await fetch("/api/admin/upload-one-story-document", { method: "POST", body: fd });
    const data = (await res.json()) as { url?: string; path?: string; error?: string };
    if (!res.ok) {
      setError(data.error ?? "Upload failed");
      return;
    }
    setPdfUrl(data.url ?? "");
    setPdfPath(data.path ?? "");
    setDirty(true);
    setMessage("PDF uploaded — save to persist.");
  }

  return (
    <form
      id="devotion-editor"
      className="space-y-4 max-w-3xl"
      onChange={() => setDirty(true)}
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          className="text-zinc-400 hover:text-cream underline"
          onClick={() => navigate(listHref)}
        >
          ← Return to devotion list
        </button>
        {prevDevotionId ? (
          <button
            type="button"
            className="text-zinc-400 hover:text-cream underline"
            onClick={() => navigate(`/admin/one-story/devotions/${prevDevotionId}`)}
          >
            ← Edit previous
          </button>
        ) : (
          <span className="text-zinc-600">← Edit previous</span>
        )}
        {nextDevotionId ? (
          <button
            type="button"
            className="text-zinc-400 hover:text-cream underline"
            onClick={() => navigate(`/admin/one-story/devotions/${nextDevotionId}`)}
          >
            Edit next →
          </button>
        ) : (
          <span className="text-zinc-600">Edit next →</span>
        )}
      </div>

      {isPublished ? (
        <p className="text-xs text-emerald-400/90 rounded border border-emerald-900/50 bg-emerald-950/20 px-3 py-2">
          This devotion is published. Saving updates the public page and future emails without
          changing its published status, day number, or URL.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="text-zinc-400">Part</span>
          <select
            name="partId"
            required
            defaultValue={devotion?.partId ?? parts[0]?.id ?? ""}
            disabled={locked}
            className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
          >
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                Part {p.partNumber}: {p.title}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-zinc-400">
            Day number {locked ? "(locked after publish)" : ""}
          </span>
          <input
            name="dayNumber"
            type="number"
            min={1}
            required
            defaultValue={devotion?.dayNumber ?? nextDayNumber}
            readOnly={locked}
            className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
          />
        </label>
      </div>

      <label className="block space-y-1 text-sm">
        <span className="text-zinc-400">Title</span>
        <input
          name="title"
          required
          defaultValue={devotion?.title ?? ""}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>

      <label className="block space-y-1 text-sm">
        <span className="text-zinc-400">Slug {locked ? "(locked)" : "(optional)"}</span>
        <input
          name="slug"
          defaultValue={devotion?.slug ?? ""}
          readOnly={locked}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>

      {(
        [
          ["lyrics", "Lyrics", devotion?.lyrics ?? ""],
          ["thought", "Thought", devotion?.thought ?? ""],
          ["reflection", "Reflection", devotion?.reflection ?? ""],
          ["response", "Response", devotion?.response ?? ""],
          ["prayer", "Prayer", devotion?.prayer ?? ""],
        ] as const
      ).map(([name, label, value]) => (
        <label key={name} className="block space-y-1 text-sm">
          <span className="text-zinc-400">{label}</span>
          <textarea
            name={name}
            rows={name === "lyrics" ? 8 : 5}
            defaultValue={value}
            className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream font-mono text-[13px] leading-relaxed"
          />
        </label>
      ))}

      <label className="block space-y-1 text-sm">
        <span className="text-zinc-400">
          Scripture (JSON array: reference, text, translation?, order)
        </span>
        <textarea
          rows={8}
          value={scriptureJson}
          onChange={(e) => {
            setScriptureJson(e.target.value);
            setDirty(true);
          }}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream font-mono text-[13px]"
        />
      </label>

      <div className="rounded-md border border-zinc-800 p-3 space-y-2 text-sm">
        <p className="text-zinc-400">
          Daily devotion PDF{" "}
          <span className="text-zinc-600">
            ({pdfPath ? (devotion?.status === "PUBLISHED" ? "published asset" : "draft-only asset") : "missing"})
          </span>
        </p>
        {pdfUrl ? (
          <p className="text-xs text-zinc-500 break-all">
            Current:{" "}
            <a href={pdfUrl} className="text-brand-primary underline" target="_blank" rel="noreferrer">
              Preview PDF
            </a>
          </p>
        ) : (
          <p className="text-xs text-zinc-600">
            No PDF attached. Bulk day-NNN.pdf upload is available on the Parts page.
          </p>
        )}
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void uploadPdf(f);
          }}
        />
        {devotion?.id && pdfUrl ? (
          <button
            type="button"
            className="text-xs text-amber-200 underline"
            onClick={() => {
              start(async () => {
                const res = await clearDevotionPdfAction(devotion.id);
                if (!res.ok) setError(res.error);
                else {
                  setPdfUrl("");
                  setPdfPath("");
                  setMessage("PDF removed.");
                  router.refresh();
                }
              });
            }}
          >
            Remove PDF
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2 sticky bottom-0 bg-black/90 py-3 border-t border-zinc-800">
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("draft")}
          className="rounded border border-zinc-600 px-3 py-2 text-cream text-sm"
        >
          {isPublished ? "Save changes" : "Save draft"}
        </button>
        {!isPublished ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => submit("publish")}
            className="rounded bg-brand-primary px-3 py-2 text-cream text-sm"
          >
            Publish
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => submit("publish")}
            className="rounded bg-brand-primary px-3 py-2 text-cream text-sm"
          >
            Save &amp; keep published
          </button>
        )}
        {devotion?.status === "PUBLISHED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => submit("unpublish")}
            className="rounded border border-amber-700/50 px-3 py-2 text-amber-200 text-sm"
          >
            Unpublish
          </button>
        ) : null}
        {devotion ? (
          <button
            type="button"
            className="rounded border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
            onClick={() => navigate(`/admin/one-story/devotions/${devotion.id}/preview`)}
          >
            Preview devotion
          </button>
        ) : null}
        {devotion ? (
          <Link
            href={`/admin/one-story/preview/email?devotionId=${devotion.id}`}
            className="rounded border border-amber-700/40 px-3 py-2 text-sm text-amber-100"
            onClick={(e) => {
              if (!confirmLeave()) e.preventDefault();
            }}
          >
            Email Preview
          </Link>
        ) : null}
        {devotion ? (
          <MarkdownExportButton
            kind="devotion"
            id={devotion.id}
            filename={`one-story-day-${formatDayNumber(devotion.dayNumber)}-${devotion.slug}.md`}
          />
        ) : null}
        {devotion?.status === "PUBLISHED" ? (
          <Link
            href={`/one-story/day/${formatDayNumber(devotion.dayNumber)}`}
            className="rounded border border-zinc-600 px-3 py-2 text-sm text-zinc-200"
            target="_blank"
          >
            Public page
          </Link>
        ) : null}
      </div>

      {dirty ? <p className="text-xs text-amber-300">Unsaved changes</p> : null}
      {message ? <p className="text-xs text-emerald-400">{message}</p> : null}
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
    </form>
  );
}
