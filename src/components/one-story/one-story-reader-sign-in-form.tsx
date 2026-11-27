"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  checkEmailHref: string;
};

export function OneStoryReaderSignInForm({ checkEmailHref }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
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
        body: JSON.stringify({ email }),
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
      <button type="submit" className="os-cta" disabled={pending}>
        {pending ? "Sending…" : "Email me a one-time link"}
      </button>
      {error ? (
        <p id="os-sign-in-error" className="os-reader-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="os-empty-note" style={{ marginTop: "1.25rem" }}>
        No password. No marketing list. Signing in is only for your forthcoming personal journey
        features.
      </p>
    </form>
  );
}
