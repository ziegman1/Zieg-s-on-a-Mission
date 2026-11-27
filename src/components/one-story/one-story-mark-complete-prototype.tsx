"use client";

import { useState } from "react";

/** Admin-preview-only completion control — not persisted. */
export function OneStoryMarkCompletePrototype({ dayLabel }: { dayLabel: string }) {
  const [complete, setComplete] = useState(false);

  return (
    <div className="os-complete-wrap">
      <button
        type="button"
        className={`os-complete-btn os-font-ui${complete ? " is-complete" : ""}`}
        aria-pressed={complete}
        onClick={() => setComplete((v) => !v)}
      >
        {complete ? `Day ${dayLabel} marked complete` : "Mark Day Complete"}
      </button>
      <p className="os-complete-note os-font-ui">
        Completion is voluntary and independent of journaling. Not saved in this prototype.
      </p>
    </div>
  );
}
