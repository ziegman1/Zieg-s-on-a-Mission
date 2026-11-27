"use client";

import { useState, useTransition } from "react";
import { commitImportAction, parseImportAction } from "../actions";
import type { OneStoryPartRecord } from "@/lib/one-story/types";
import type { MarkdownImportParseResult } from "@/lib/one-story/import-parse";

export function ImportClient({ parts }: { parts: OneStoryPartRecord[] }) {
  const [markdown, setMarkdown] = useState("");
  const [parsed, setParsed] = useState<MarkdownImportParseResult | null>(null);
  const [partId, setPartId] = useState(parts[0]?.id ?? "");
  const [createPartFromHint, setCreatePartFromHint] = useState(true);
  const [publishAfterImport, setPublishAfterImport] = useState(false);
  const [allowUnrecognized, setAllowUnrecognized] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-4 text-sm">
      <textarea
        value={markdown}
        onChange={(e) => setMarkdown(e.target.value)}
        rows={16}
        placeholder="# Part 1: Title&#10;&#10;## Day 001: Title&#10;&#10;### Lyrics&#10;..."
        className="w-full rounded border border-zinc-700 bg-black px-3 py-2 font-mono text-[13px] text-cream"
      />
      <input
        type="file"
        accept=".md,text/markdown,text/plain"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setMarkdown(await f.text());
        }}
      />

      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={partId}
          onChange={(e) => setPartId(e.target.value)}
          className="rounded border border-zinc-700 bg-black px-2 py-1.5 text-cream"
        >
          <option value="">(use part hint / create)</option>
          {parts.map((p) => (
            <option key={p.id} value={p.id}>
              Part {p.partNumber}: {p.title}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-zinc-400">
          <input
            type="checkbox"
            checked={createPartFromHint}
            onChange={(e) => setCreatePartFromHint(e.target.checked)}
          />
          Create part from Markdown hint if needed
        </label>
        <label className="flex items-center gap-2 text-zinc-400">
          <input
            type="checkbox"
            checked={allowUnrecognized}
            onChange={(e) => setAllowUnrecognized(e.target.checked)}
          />
          Allow unrecognized content
        </label>
        <label className="flex items-center gap-2 text-amber-200/80">
          <input
            type="checkbox"
            checked={publishAfterImport}
            onChange={(e) => setPublishAfterImport(e.target.checked)}
          />
          Authorize bulk publish after import
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || !markdown.trim()}
          className="rounded border border-zinc-600 px-3 py-2 text-cream"
          onClick={() => {
            setError(null);
            setResult(null);
            start(async () => {
              const res = await parseImportAction(markdown);
              setParsed(res);
            });
          }}
        >
          Preview parse
        </button>
        <button
          type="button"
          disabled={pending || !markdown.trim()}
          className="rounded bg-brand-primary px-3 py-2 text-cream"
          onClick={() => {
            setError(null);
            setResult(null);
            start(async () => {
              const res = await commitImportAction(markdown, {
                partId: partId || null,
                createPartFromHint,
                publishAfterImport,
                allowUnrecognized,
                skipDayNumbers: [],
              });
              if (!res.ok) setError(res.error);
              else
                setResult(
                  `Created ${res.createdIds.length} draft(s); skipped ${res.skipped.length}. Part ${res.partId}${res.partCreated ? " (new)" : ""}.`,
                );
            });
          }}
        >
          Import as drafts
        </button>
      </div>

      {error ? <p className="text-red-400">{error}</p> : null}
      {result ? <p className="text-emerald-400">{result}</p> : null}

      {parsed ? (
        <div className="rounded-md border border-zinc-800 bg-zinc-900 p-4 space-y-3">
          <h2 className="text-cream">Parse preview</h2>
          {parsed.partHint ? (
            <p className="text-zinc-400">
              Part hint: {parsed.partHint.partNumber} — {parsed.partHint.title}
            </p>
          ) : null}
          {parsed.warnings.map((w) => (
            <p key={w} className="text-amber-200 text-xs">
              {w}
            </p>
          ))}
          {parsed.leadingUnrecognized.length ? (
            <p className="text-amber-200 text-xs">
              Leading unrecognized: {parsed.leadingUnrecognized.length} line(s)
            </p>
          ) : null}
          <ul className="space-y-2">
            {parsed.devotions.map((d) => (
              <li key={d.dayNumber} className="border border-zinc-800 rounded px-3 py-2">
                <p className="text-cream">
                  Day {d.dayNumber}: {d.title}
                </p>
                {d.missingRequired.length ? (
                  <p className="text-xs text-amber-200">
                    Missing for publish: {d.missingRequired.join(", ")}
                  </p>
                ) : (
                  <p className="text-xs text-emerald-400/80">Complete for publish</p>
                )}
                {d.unrecognizedSections.length ? (
                  <p className="text-xs text-amber-200">
                    Unrecognized:{" "}
                    {d.unrecognizedSections.map((u) => u.heading).join(", ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
