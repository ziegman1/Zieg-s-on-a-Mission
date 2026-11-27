"use client";

import { useState } from "react";
import Link from "next/link";

type Props = {
  token: string;
  emailHint: string;
  homeHref: string;
  subscribeHref: string;
  manageHref?: string;
  previewMode?: boolean;
};

export function OneStorySubscribeConfirmForm({
  token,
  emailHint,
  homeHref,
  subscribeHref,
  manageHref,
  previewMode = false,
}: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [nextDay, setNextDay] = useState<number | null>(null);

  const endpoint = previewMode
    ? "/api/one-story/subscribe/preview/confirm"
    : "/api/one-story/subscribe/confirm";

  async function onConfirm() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        subscription?: { nextDayNumber: number };
      };
      if (!res.ok) {
        setError(data.error ?? "Unable to confirm.");
        return;
      }
      setNextDay(data.subscription?.nextDayNumber ?? 1);
      setDone(true);
    } catch {
      setError("Unable to confirm.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
        <p>Your daily journey is confirmed.</p>
        <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
          You will begin with Day {String(nextDay ?? 1).padStart(3, "0")}. Daily delivery activates
          when the publication turns that feature on — enrollment alone does not start sending.
        </p>
        {manageHref ? (
          <p style={{ marginTop: "1.5rem" }}>
            <Link href={manageHref} className="os-cta">
              Manage subscription
            </Link>
          </p>
        ) : null}
        <p style={{ marginTop: "1rem" }}>
          <Link href={homeHref} className="os-inline-home">
            Return home
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
      <p>
        Confirm daily ONE STORY emails for <span className="os-account-mono">{emailHint}</span>?
      </p>
      <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
        This step verifies your email and consent. Opening this page alone does not subscribe you.
      </p>
      {error ? (
        <p className="os-account-banner os-account-banner--err" role="alert">
          {error}
        </p>
      ) : null}
      <div className="os-account-actions" style={{ justifyContent: "center" }}>
        <button type="button" className="os-cta" disabled={pending} onClick={onConfirm}>
          {pending ? "Confirming…" : "Confirm subscription"}
        </button>
      </div>
      <p className="os-empty-note" style={{ marginTop: "1.25rem" }}>
        Link expired?{" "}
        <Link href={subscribeHref} className="os-inline-home">
          Request a new confirmation
        </Link>
      </p>
    </div>
  );
}
