"use client";

import { useState, useTransition } from "react";
import { savePartAction } from "../actions";
import type { OneStoryPartRecord } from "@/lib/one-story/types";

export function PartEditorForm({ part }: { part: OneStoryPartRecord | null }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function submit(intent: "draft" | "publish" | "unpublish") {
    setMessage(null);
    setError(null);
    const form = document.getElementById(
      part ? `part-form-${part.id}` : "part-form-new",
    ) as HTMLFormElement | null;
    if (!form) return;
    const fd = new FormData(form);
    start(async () => {
      const result = await savePartAction(
        part?.id ?? null,
        {
          partNumber: Number(fd.get("partNumber")),
          title: String(fd.get("title") ?? ""),
          slug: String(fd.get("slug") ?? "") || undefined,
          description: String(fd.get("description") ?? ""),
          introduction: String(fd.get("introduction") ?? ""),
          songTitle: String(fd.get("songTitle") ?? "") || null,
          audioUrl:
            String(fd.get("audioUrl") ?? "").trim() ||
            (part?.audioUrl?.startsWith("/api/one-story/media/audio/")
              ? part.audioUrl
              : null),
          musicVideoUrl: String(fd.get("musicVideoUrl") ?? "") || null,
          coverImageUrl: String(fd.get("coverImageUrl") ?? "") || null,
          coverImagePath: String(fd.get("coverImagePath") ?? "") || null,
          sortOrder: Number(fd.get("sortOrder") || fd.get("partNumber") || 0),
        },
        intent,
      );
      if (!result.ok) setError(result.error);
      else setMessage(intent === "publish" ? "Published." : "Saved.");
    });
  }

  const id = part ? `part-form-${part.id}` : "part-form-new";

  return (
    <form id={id} className="mt-3 grid gap-2 text-sm" onSubmit={(e) => e.preventDefault()}>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-zinc-400">Part number</span>
          <input
            name="partNumber"
            type="number"
            min={1}
            required
            defaultValue={part?.partNumber ?? 1}
            className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
          />
        </label>
        <label className="space-y-1">
          <span className="text-zinc-400">Sort order</span>
          <input
            name="sortOrder"
            type="number"
            defaultValue={part?.sortOrder ?? part?.partNumber ?? 1}
            className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
          />
        </label>
      </div>
      <label className="space-y-1">
        <span className="text-zinc-400">Title</span>
        <input
          name="title"
          required
          defaultValue={part?.title ?? ""}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>
      <label className="space-y-1">
        <span className="text-zinc-400">Slug (optional)</span>
        <input
          name="slug"
          defaultValue={part?.slug ?? ""}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>
      <label className="space-y-1">
        <span className="text-zinc-400">Description</span>
        <textarea
          name="description"
          rows={2}
          defaultValue={part?.description ?? ""}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>
      <label className="space-y-1">
        <span className="text-zinc-400">Introduction</span>
        <textarea
          name="introduction"
          rows={4}
          defaultValue={part?.introduction ?? ""}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>
      <label className="space-y-1">
        <span className="text-zinc-400">Song title (optional)</span>
        <input
          name="songTitle"
          defaultValue={part?.songTitle ?? ""}
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>
      <label className="space-y-1">
        <span className="text-zinc-400">
          External audio URL (optional — use Multimedia panel to upload a file)
        </span>
        <input
          name="audioUrl"
          defaultValue={
            part?.audioUrl?.startsWith("/api/one-story/media/audio/")
              ? ""
              : (part?.audioUrl ?? "")
          }
          placeholder="https://…"
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>
      <label className="space-y-1">
        <span className="text-zinc-400">Music video URL (YouTube, optional)</span>
        <input
          name="musicVideoUrl"
          defaultValue={part?.musicVideoUrl ?? ""}
          placeholder="https://www.youtube.com/watch?v=…"
          className="w-full rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        />
      </label>
      {/* Preserve stored cover fields when saving textual part metadata */}
      <input type="hidden" name="coverImageUrl" defaultValue={part?.coverImageUrl ?? ""} />
      <input type="hidden" name="coverImagePath" defaultValue={part?.coverImagePath ?? ""} />
      <div className="flex flex-wrap gap-2 pt-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("draft")}
          className="rounded border border-zinc-600 px-3 py-1.5 text-cream"
        >
          Save draft
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => submit("publish")}
          className="rounded bg-brand-primary px-3 py-1.5 text-cream"
        >
          Publish
        </button>
        {part?.status === "PUBLISHED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => submit("unpublish")}
            className="rounded border border-amber-700/50 px-3 py-1.5 text-amber-200"
          >
            Unpublish
          </button>
        ) : null}
      </div>
      {message ? <p className="text-emerald-400 text-xs">{message}</p> : null}
      {error ? <p className="text-red-400 text-xs">{error}</p> : null}
    </form>
  );
}
