"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Admin-only control to clear interactive simulated reader activity.
 */
export function OneStoryPreviewResetControl() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onReset() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/one-story/journey/preview/reset", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Unable to reset simulated journey.");
        setPending(false);
        return;
      }
      setConfirming(false);
      setPending(false);
      router.refresh();
    } catch {
      setError("Unable to reset simulated journey.");
      setPending(false);
    }
  }

  return (
    <div className="os-preview-reset os-font-ui">
      <button
        type="button"
        className="os-journal-delete"
        disabled={pending}
        onClick={onReset}
      >
        {confirming ? "Confirm reset simulated journey" : "Reset Simulated Journey"}
      </button>
      {confirming ? (
        <button
          type="button"
          className="os-journal-cancel"
          disabled={pending}
          onClick={() => setConfirming(false)}
        >
          Cancel
        </button>
      ) : null}
      <p className="os-empty-note" style={{ marginTop: "0.5rem" }}>
        Clears mock journal, bookmarks, and completion for this interactive preview session only.
        Does not write to the shared database.
      </p>
      {error ? <p className="os-reader-error">{error}</p> : null}
    </div>
  );
}
