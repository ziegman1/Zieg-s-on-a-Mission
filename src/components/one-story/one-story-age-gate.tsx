"use client";

import { useState } from "react";
import { ONE_STORY_AGE_ELIGIBILITY_WORDING } from "@/lib/one-story/privacy/consent-copy";

type Props = {
  onConfirmed: () => void;
  /** Full-page gate vs compact block inside a devotion section. */
  variant?: "page" | "inline";
};

/**
 * One-time gate for existing signed-in readers who have no recorded age eligibility.
 * Does not invent prior consent — only records an explicit confirmation.
 */
export function OneStoryAgeGate({ onConfirmed, variant = "page" }: Props) {
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checked) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/one-story/account/age-eligibility", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ageConfirmed: true }),
        credentials: "same-origin",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to save confirmation.");
        return;
      }
      onConfirmed();
    } catch {
      setError("Unable to save confirmation.");
    } finally {
      setPending(false);
    }
  }

  const form = (
    <form className="os-reader-form" onSubmit={onSubmit} style={{ maxWidth: "36rem" }}>
      <label className="os-account-radio" style={{ alignItems: "flex-start" }}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          disabled={pending}
          style={{ marginTop: "0.35rem" }}
        />
        <span>{ONE_STORY_AGE_ELIGIBILITY_WORDING}</span>
      </label>
      {error ? (
        <p className="os-reader-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="os-cta" disabled={pending || !checked}>
        {pending ? "Saving…" : "Continue"}
      </button>
    </form>
  );

  if (variant === "inline") {
    return (
      <section className="os-section os-my-response" aria-labelledby="os-age-gate-heading">
        <h2 id="os-age-gate-heading" className="os-section-label">
          Confirm eligibility
        </h2>
        <p className="os-my-response-intro">
          Personal journal and account features are available to adults 18 years of age or older.
          Public devotionals remain freely readable without confirmation.
        </p>
        {form}
      </section>
    );
  }

  return (
    <div className="one-story-shell os-static-page">
      <header className="os-devotion-header">
        <p className="os-devotion-wordmark">ONE STORY</p>
        <h1 className="os-devotion-title">Confirm eligibility</h1>
      </header>
      <p className="os-part-desc-hero" style={{ maxWidth: "36rem" }}>
        Reader accounts, personal journals, and related personal features are available to adults
        18 years of age or older. Public devotionals remain freely readable without an account.
      </p>
      {form}
    </div>
  );
}
