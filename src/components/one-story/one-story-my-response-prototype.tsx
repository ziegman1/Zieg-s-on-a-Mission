"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * Admin-preview-only journaling prototype.
 * State lives in React memory for this page session — nothing is persisted or transmitted.
 */
export function OneStoryMyResponsePrototype({ dayLabel }: { dayLabel: string }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const wordCount = useMemo(() => {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [text]);

  useEffect(() => {
    if (!text.trim()) {
      setStatus("idle");
      return;
    }
    setStatus("saving");
    const t = window.setTimeout(() => {
      setStatus("saved");
      setLastSavedAt(
        new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      );
    }, 650);
    return () => window.clearTimeout(t);
  }, [text]);

  return (
    <section className="os-section os-my-response" aria-labelledby="os-my-response-heading">
      <h2 id="os-my-response-heading" className="os-section-label">
        MY RESPONSE
      </h2>
      <p className="os-my-response-intro">
        Take a moment to record what the Lord is teaching you, what you are wrestling with, or how
        you intend to respond.
      </p>
      <label className="os-sr-only" htmlFor={`os-journal-${dayLabel}`}>
        Journal response for {dayLabel}
      </label>
      <textarea
        id={`os-journal-${dayLabel}`}
        className="os-journal-area"
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write freely…"
        spellCheck
      />
      <div className="os-journal-meta os-font-ui">
        <span>
          {status === "saving"
            ? "Saving…"
            : status === "saved"
              ? `Saved locally in this preview${lastSavedAt ? ` · ${lastSavedAt}` : ""}`
              : "Not saved yet"}
        </span>
        <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
      </div>
      <p className="os-journal-privacy os-font-ui">
        <strong>Privacy (future):</strong> Journal entries will be private to your account, encrypted
        in transit, and never used for fundraising, marketing, ministry evaluation, or audience
        profiling. This preview keeps text only in your browser session and does not store or send
        it.
      </p>
      <p className="os-prototype-badge os-font-ui">Design prototype · in-memory only</p>
    </section>
  );
}
