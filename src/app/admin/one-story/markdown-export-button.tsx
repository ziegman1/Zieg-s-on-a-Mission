"use client";

import { useState, useTransition } from "react";
import {
  exportDevotionMarkdownAction,
  exportPartMarkdownAction,
} from "./actions";

type Props =
  | { kind: "devotion"; id: string; filename: string }
  | { kind: "part"; id: string; filename: string };

export function MarkdownExportButton(props: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function download() {
    setError(null);
    start(async () => {
      try {
        const markdown =
          props.kind === "devotion"
            ? await exportDevotionMarkdownAction(props.id)
            : await exportPartMarkdownAction(props.id);
        const blob = new Blob([markdown], {
          type: "text/markdown;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = props.filename.endsWith(".md")
          ? props.filename
          : `${props.filename}.md`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    });
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={download}
        className="rounded border border-zinc-600 px-3 py-2 text-sm text-zinc-200 hover:border-zinc-400 disabled:opacity-50"
      >
        {pending ? "Exporting…" : "Download Markdown"}
      </button>
      {error ? <span className="text-xs text-amber-200">{error}</span> : null}
    </span>
  );
}
