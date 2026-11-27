"use client";

import { useState } from "react";
import Link from "next/link";

type Props = {
  token: string;
  email: string;
  alreadyUnsubscribed: boolean;
  homeHref: string;
  subscribeHref: string;
  previewMode?: boolean;
};

/**
 * Intentional unsubscribe confirm — GET landing alone does not unsubscribe.
 * Separate POST supports List-Unsubscribe-Post / one-click from mail clients.
 */
export function OneStoryUnsubscribeForm({
  token,
  email,
  alreadyUnsubscribed,
  homeHref,
  subscribeHref,
  previewMode = false,
}: Props) {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(alreadyUnsubscribed);
  const [error, setError] = useState<string | null>(null);

  const endpoint = previewMode
    ? "/api/one-story/subscribe/preview/unsubscribe"
    : "/api/one-story/subscribe/unsubscribe";

  async function onUnsubscribe() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to unsubscribe.");
        return;
      }
      setDone(true);
    } catch {
      setError("Unable to unsubscribe.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
        <p>You are unsubscribed from daily ONE STORY emails.</p>
        <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
          This does not delete a reader account or change other Zieg&apos;s on a Mission
          communications. We will not silently restart delivery.
        </p>
        <p style={{ marginTop: "1.25rem" }}>
          <Link href={homeHref} className="os-cta">
            Return home
          </Link>
        </p>
        <p className="os-empty-note" style={{ marginTop: "1rem" }}>
          Changed your mind?{" "}
          <Link href={subscribeHref}>Renew consent</Link>
        </p>
      </div>
    );
  }

  return (
    <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
      <p>
        Stop daily ONE STORY emails for <span className="os-account-mono">{email}</span>?
      </p>
      <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
        Opening this page does not unsubscribe you. Confirm below when you are ready.
      </p>
      {error ? (
        <p className="os-account-banner os-account-banner--err" role="alert">
          {error}
        </p>
      ) : null}
      <div className="os-account-actions" style={{ justifyContent: "center" }}>
        <button
          type="button"
          className="os-cta os-cta-danger"
          disabled={pending}
          onClick={onUnsubscribe}
        >
          {pending ? "Unsubscribing…" : "Confirm unsubscribe"}
        </button>
      </div>
    </div>
  );
}
