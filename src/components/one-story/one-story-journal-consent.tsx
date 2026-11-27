"use client";

import Link from "next/link";
import { useState } from "react";
import { ONE_STORY_JOURNAL_CONSENT_WORDING } from "@/lib/one-story/privacy/consent-copy";

type Props = {
  privacyHref: string;
  onConsented: () => void;
  previewMode?: boolean;
};

export function OneStoryJournalConsent({
  privacyHref,
  onConsented,
  previewMode = false,
}: Props) {
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checked) return;
    setPending(true);
    setError(null);
    try {
      const endpoint = previewMode
        ? "/api/one-story/account/preview/journal-consent"
        : "/api/one-story/account/journal-consent";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ consent: true }),
        credentials: "same-origin",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to record consent right now.");
        return;
      }
      onConsented();
    } catch {
      setError("Unable to record consent right now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="os-section os-my-response" aria-labelledby="os-journal-consent-heading">
      <h2 id="os-journal-consent-heading" className="os-section-label">
        Your Personal Journal
      </h2>
      <p className="os-my-response-intro">
        MY RESPONSE is your private space for personal reflection. Your entries may contain sensitive
        information, including your religious beliefs and personal experiences.
      </p>
      <p className="os-my-response-guest">
        Your reflections are encrypted before storage and are not used for fundraising, marketing or
        advertising.
      </p>
      <form className="os-reader-form" onSubmit={onSubmit}>
        <label className="os-account-radio" style={{ alignItems: "flex-start" }}>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            disabled={pending}
            style={{ marginTop: "0.35rem" }}
          />
          <span>{ONE_STORY_JOURNAL_CONSENT_WORDING}</span>
        </label>
        <p className="os-empty-note" style={{ marginTop: "0.85rem" }}>
          You may withdraw your consent and delete your saved journal entries at any time. Learn more
          in our{" "}
          <Link href={privacyHref} className="os-inline-home">
            Privacy Policy
          </Link>
          .
        </p>
        {error ? (
          <p className="os-reader-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="os-cta" disabled={pending || !checked}>
          {pending ? "Saving…" : "Begin My Journal"}
        </button>
      </form>
    </section>
  );
}
