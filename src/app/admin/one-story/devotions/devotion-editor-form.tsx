"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { clearDevotionPdfAction, saveDevotionAction } from "../actions";
import { MarkdownExportButton } from "../markdown-export-button";
import type {
  OneStoryDevotionRecord,
  OneStoryPartRecord,
  OneStoryScripturePassage,
} from "@/lib/one-story/types";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION } from "@/lib/one-story/scripture-attribution";
import { oneStoryPdfDownloadPath } from "@/lib/one-story/storage-paths";

type Props = {
  devotion: OneStoryDevotionRecord | null;
  parts: OneStoryPartRecord[];
  nextDayNumber: number;
  prevDevotionId?: string | null;
  nextDevotionId?: string | null;
  listHref?: string;
};

function emptyPassage(order: number): OneStoryScripturePassage {
  return {
    reference: "",
    text: "",
    translation: ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION,
    order,
  };
}

function passagesFromDevotion(
  devotion: OneStoryDevotionRecord | null,
): OneStoryScripturePassage[] {
  if (devotion?.scripture?.length) {
    return devotion.scripture.map((p, idx) => ({
      reference: p.reference ?? "",
      text: p.text ?? "",
      translation: p.translation?.trim() || ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION,
      order: p.order ?? idx + 1,
    }));
  }
  return [emptyPassage(1)];
}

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
  const [passages, setPassages] = useState<OneStoryScripturePassage[]>(() =>
    passagesFromDevotion(devotion),
  );

  const isPublished = devotion?.status === "PUBLISHED";
  const locked = Boolean(devotion && (devotion.status === "PUBLISHED" || devotion.publishedAt));
  const lockedPartId = devotion?.partId ?? "";
  const lockedDayNumber = devotion?.dayNumber ?? nextDayNumber;
  const lockedSlug = devotion?.slug ?? "";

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

  function markDirty() {
    setDirty(true);
  }

  function updatePassage(
    index: number,
    field: keyof OneStoryScripturePassage,
    value: string,
  ) {
    setPassages((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    );
    markDirty();
  }

  function addPassage() {
    setPassages((prev) => [...prev, emptyPassage(prev.length + 1)]);
    markDirty();
  }

  function removePassage(index: number) {
    setPassages((prev) => {
      if (prev.length <= 1) return [emptyPassage(1)];
      return prev.filter((_, i) => i !== index).map((p, i) => ({ ...p, order: i + 1 }));
    });
    markDirty();
  }

  function movePassage(index: number, direction: -1 | 1) {
    setPassages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const tmp = next[index]!;
      next[index] = next[target]!;
      next[target] = tmp;
      return next.map((p, i) => ({ ...p, order: i + 1 }));
    });
    markDirty();
  }

  function readForm(form: HTMLFormElement) {
    const fd = new FormData(form);
    // Disabled <select name="partId"> is omitted from FormData — use locked identity.
    const partId = locked
      ? lockedPartId
      : String(fd.get("partId") ?? lockedPartId ?? "");
    const dayNumber = locked
      ? lockedDayNumber
      : Number(fd.get("dayNumber") ?? lockedDayNumber);
    const slug = locked
      ? lockedSlug
      : String(fd.get("slug") ?? "") || undefined;

    const scripture = passages
      .map((p, idx) => ({
        reference: p.reference.trim(),
        text: p.text,
        translation:
          p.translation?.trim() || ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION,
        order: idx + 1,
      }))
      .filter((p) => p.reference || p.text.trim());

    return {
      partId,
      dayNumber,
      title: String(fd.get("title") ?? ""),
      slug,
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
        if (intent === "publish") {
          setMessage(isPublished ? "Published content updated." : "Published.");
        } else if (intent === "unpublish") setMessage("Unpublished.");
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

      {/* Locked identity: disabled controls are omitted from FormData — keep hidden backups. */}
      {locked ? (
        <>
          <input type="hidden" name="partId" value={lockedPartId} />
          <input type="hidden" name="dayNumber" value={String(lockedDayNumber)} />
          <input type="hidden" name="slug" value={lockedSlug} />
        </>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="text-zinc-400">Part</span>
          <select
            name={locked ? undefined : "partId"}
            required={!locked}
            defaultValue={devotion?.partId ?? parts[0]?.id ?? ""}
            disabled={locked}
            className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream disabled:opacity-70"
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
            name={locked ? undefined : "dayNumber"}
            type="number"
            min={1}
            required={!locked}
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
          name={locked ? undefined : "slug"}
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

      <fieldset className="space-y-3 rounded-md border border-zinc-800 p-3">
        <legend className="px-1 text-sm text-zinc-300">Scripture passages</legend>
        <p className="text-xs text-zinc-500">
          Enter reference, quotation, and translation for each passage. New passages default to{" "}
          {ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION}.
        </p>
        {passages.map((passage, index) => (
          <div
            key={`passage-${index}`}
            className="space-y-2 rounded border border-zinc-800 bg-zinc-950/40 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs uppercase tracking-wide text-zinc-500">
                Passage {index + 1}
              </p>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  className="text-zinc-400 underline disabled:opacity-40"
                  disabled={index === 0}
                  onClick={() => movePassage(index, -1)}
                >
                  Move up
                </button>
                <button
                  type="button"
                  className="text-zinc-400 underline disabled:opacity-40"
                  disabled={index === passages.length - 1}
                  onClick={() => movePassage(index, 1)}
                >
                  Move down
                </button>
                <button
                  type="button"
                  className="text-amber-200 underline"
                  onClick={() => removePassage(index)}
                >
                  Remove
                </button>
              </div>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="text-zinc-400">Reference</span>
              <input
                value={passage.reference}
                onChange={(e) => updatePassage(index, "reference", e.target.value)}
                placeholder="e.g. Psalm 90:2"
                className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-zinc-400">Quotation</span>
              <textarea
                rows={4}
                value={passage.text}
                onChange={(e) => updatePassage(index, "text", e.target.value)}
                className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream font-mono text-[13px] leading-relaxed"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-zinc-400">Translation</span>
              <input
                value={passage.translation ?? ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION}
                onChange={(e) => updatePassage(index, "translation", e.target.value)}
                className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
              />
            </label>
          </div>
        ))}
        <button
          type="button"
          onClick={addPassage}
          className="rounded border border-zinc-600 px-3 py-1.5 text-sm text-cream"
        >
          Add Scripture passage
        </button>
      </fieldset>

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
