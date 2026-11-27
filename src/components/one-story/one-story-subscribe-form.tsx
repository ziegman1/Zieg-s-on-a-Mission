"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ONE_STORY_AGE_ELIGIBILITY_WORDING } from "@/lib/one-story/privacy/consent-copy";
import { ONE_STORY_CONSENT_WORDING } from "@/lib/one-story/subscriptions/consent-copy";

type Props = {
  checkEmailHref: string;
  /** Admin preview posts to mock API. */
  previewMode?: boolean;
};

export function OneStorySubscribeForm({
  checkEmailHref,
  previewMode = false,
}: Props) {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const endpoint = previewMode
    ? "/api/one-story/subscribe/preview/request"
    : "/api/one-story/subscribe/request";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          firstName: firstName.trim() || null,
          consent,
          ageConfirmed,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to submit right now.");
        return;
      }
      router.push(checkEmailHref);
    } catch {
      setError("Unable to submit right now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="os-reader-form os-subscribe-form" onSubmit={onSubmit} noValidate>
      <label className="os-account-label" htmlFor="os-sub-first-name">
        First name <span className="os-empty-note">(optional)</span>
      </label>
      <input
        id="os-sub-first-name"
        className="os-account-input"
        name="firstName"
        autoComplete="given-name"
        value={firstName}
        maxLength={80}
        onChange={(e) => setFirstName(e.target.value)}
        disabled={pending}
      />

      <label className="os-account-label" htmlFor="os-sub-email">
        Email address
      </label>
      <input
        id="os-sub-email"
        className="os-account-input"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={pending}
      />

      <label className="os-account-radio" style={{ marginTop: "1.25rem", alignItems: "flex-start" }}>
        <input
          type="checkbox"
          checked={ageConfirmed}
          onChange={(e) => setAgeConfirmed(e.target.checked)}
          disabled={pending}
          style={{ marginTop: "0.35rem" }}
        />
        <span>{ONE_STORY_AGE_ELIGIBILITY_WORDING}</span>
      </label>

      <label className="os-account-radio" style={{ marginTop: "0.85rem", alignItems: "flex-start" }}>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          disabled={pending}
          required
          style={{ marginTop: "0.35rem" }}
        />
        <span>{ONE_STORY_CONSENT_WORDING}</span>
      </label>

      {error ? (
        <p className="os-account-banner os-account-banner--err" role="alert">
          {error}
        </p>
      ) : null}

      <div className="os-account-actions">
        <button
          type="submit"
          className="os-cta"
          disabled={pending || !consent || !ageConfirmed || !email.trim()}
        >
          {pending ? "Sending…" : "Begin My Journey"}
        </button>
      </div>
      <p className="os-empty-note" style={{ marginTop: "1rem", textAlign: "center" }}>
        Free. No reader account required. Age eligibility and email consent are separate. Unsubscribe
        at any time.
      </p>
    </form>
  );
}
