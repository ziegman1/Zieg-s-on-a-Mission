"use client";

import { useState, useTransition } from "react";
import { bulkPublishAction } from "../actions";

export function BulkPublishControls({ draftIds }: { draftIds: string[] }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);

  if (draftIds.length === 0) return null;

  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900 px-3 py-3 text-sm space-y-2">
      <p className="text-zinc-400">
        Bulk-publish consecutive valid drafts (sequence rules still apply). {draftIds.length}{" "}
        draft(s) in current list.
      </p>
      <button
        type="button"
        disabled={pending}
        className="rounded bg-brand-primary px-3 py-1.5 text-cream disabled:opacity-50"
        onClick={() => {
          setResult(null);
          start(async () => {
            const res = await bulkPublishAction(draftIds);
            if (!res.ok) setResult(res.error);
            else
              setResult(
                `Published ${res.published.length}; skipped ${res.skipped.length}.`,
              );
          });
        }}
      >
        Publish consecutive drafts
      </button>
      {result ? <p className="text-xs text-zinc-400">{result}</p> : null}
    </div>
  );
}
