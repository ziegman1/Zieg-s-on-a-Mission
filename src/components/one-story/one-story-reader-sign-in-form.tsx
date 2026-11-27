"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ONE_STORY_AGE_ELIGIBILITY_WORDING } from "@/lib/one-story/privacy/consent-copy";

type Props = {
  checkEmailHref: string;
  privacyHref?: string;
};

export function OneStoryReaderSignInForm({ checkEmailHref, privacyHref }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/one-story/auth/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, ageConfirmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to start sign-in right now.");
        setPending(false);
        return;
      }
      // Do not put the reader's email in the URL (history, analytics, Referer).
      router.push(checkEmailHref);
    } catch {
      setError("Unable to start sign-in right now.");
      setPending(false);
    }
  }

  return (
    <form className="os-reader-form" onSubmit={onSubmit}>
      <label className="os-reader-label" htmlFor="os-reader-email">
        Email address
      </label>
      <input
        id="os-reader-email"
        className="os-reader-input"
        type="email"
        name="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={pending}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "os-sign-in-error" : undefined}
      />

      <label className="os-account-radio" style={{ marginTop: "1.25rem", alignItems: "flex-start" }}>
        <input
          type="checkbox"
          checked={ageConfirmed}
          onChange={(e) => setAgeConfirmed(e.target.checked)}
          disabled={pending}
          style={{ marginTop: "0.35rem" }}
        />
        <span>
          {ONE_STORY_AGE_ELIGIBILITY_WORDING}
          <span className="os-empty-note" style={{ display: "block", marginTop: "0.35rem" }}>
            Required for new accounts and for accounts that have not yet confirmed eligibility.
            Returning readers who already confirmed do not need to check this again.
          </span>
        </span>
      </label>

      <button type="submit" className="os-cta" disabled={pending}>
        {pending ? "Sending…" : "Email me a one-time link"}
      </button>
      {error ? (
        <p id="os-sign-in-error" className="os-reader-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="os-empty-note" style={{ marginTop: "1.25rem" }}>
        No password. Reader accounts are for personal journey features and are independent of email
        subscriptions.
        {privacyHref ? (
          <>
            {" "}
            <a href={privacyHref}>Privacy Policy</a>
          </>
        ) : null}
      </p>
    </form>
  );
}
