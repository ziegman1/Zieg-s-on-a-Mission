"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { buildOneStoryDayHref } from "@/lib/one-story/nav-routes";

type NextInfo = {
  dayNumber: number;
  title: string;
} | null;

type Props = {
  devotionId: string;
  dayLabel: string;
  initiallyComplete: boolean;
  /** Serializable day URL base, e.g. "/one-story/day" or "/admin/one-story/preview/day". */
  dayBase: string;
  mode?: "live" | "preview";
  apiPath?: string;
};

export function OneStoryMarkComplete({
  devotionId,
  dayLabel,
  initiallyComplete,
  dayBase,
  mode = "live",
  apiPath = "/api/one-story/journey/progress",
}: Props) {
  const [complete, setComplete] = useState(initiallyComplete);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState<NextInfo>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(apiPath, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ devotionId, completed: !complete }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        progress?: { completed: boolean };
        next?: { dayNumber: number; title: string } | null;
      };
      if (!res.ok) {
        setError(data.error || "Unable to update right now.");
        setPending(false);
        return;
      }
      setComplete(Boolean(data.progress?.completed));
      setNext(
        data.next
          ? { dayNumber: data.next.dayNumber, title: data.next.title }
          : null,
      );
    } catch {
      setError("Unable to update right now.");
    }
    setPending(false);
  }

  return (
    <div className="os-complete-wrap">
      <button
        type="button"
        className={`os-complete-btn os-font-ui${complete ? " is-complete" : ""}`}
        aria-pressed={complete}
        disabled={pending}
        onClick={toggle}
      >
        {complete ? `Day ${dayLabel} marked complete` : "Mark as Complete"}
      </button>
      {complete ? (
        <button
          type="button"
          className="os-journal-cancel os-font-ui"
          style={{ marginLeft: "0.75rem" }}
          disabled={pending}
          onClick={toggle}
        >
          Mark unread
        </button>
      ) : null}
      <p className="os-complete-note os-font-ui">
        Completion is voluntary and independent of journaling
        {mode === "preview" ? " · simulated in preview" : ""}.
      </p>
      {error ? <p className="os-reader-error">{error}</p> : null}
      {complete && next ? (
        <p style={{ marginTop: "1rem" }}>
          <Link href={buildOneStoryDayHref(dayBase, next.dayNumber)} className="os-cta">
            Continue to Day {formatDayNumber(next.dayNumber)}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
