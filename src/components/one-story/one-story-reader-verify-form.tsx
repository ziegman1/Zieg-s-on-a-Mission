"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  token: string;
  /** Safe internal post-auth destination (owner hub / journey / account). */
  nextHref: string;
  signInHref: string;
};

export function OneStoryReaderVerifyForm({ token, nextHref, signInHref }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onConfirm() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/one-story/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "This sign-in link is invalid or has expired.");
        setPending(false);
        return;
      }
      router.replace(nextHref);
      router.refresh();
    } catch {
      setError("Unable to complete sign-in right now.");
      setPending(false);
    }
  }

  return (
    <div className="os-reader-form" style={{ textAlign: "center" }}>
      <p className="os-empty-note">
        To keep this link safe from automated email scanners, confirm below to enter your personal
        space.
      </p>
      <button type="button" className="os-cta" disabled={pending || !token} onClick={onConfirm}>
        {pending ? "Entering…" : "Enter ONE STORY"}
      </button>
      {error ? (
        <p className="os-reader-error">
          {error}{" "}
          <a href={signInHref} className="os-inline-home" referrerPolicy="no-referrer">
            Request a new link
          </a>
        </p>
      ) : null}
    </div>
  );
}
