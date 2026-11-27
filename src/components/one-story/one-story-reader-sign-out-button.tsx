"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  signInHref: string;
};

export function OneStoryReaderSignOutButton({ signInHref }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/one-story/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || data.ok === false) {
        setError(
          data.error ||
            "Sign-out could not be completed. Your session may still be active — try again.",
        );
        setPending(false);
        return;
      }
      router.replace(signInHref);
      router.refresh();
    } catch {
      setError(
        "Sign-out could not be completed. Your session may still be active — try again.",
      );
      setPending(false);
    }
  }

  return (
    <span className="os-sign-out-wrap">
      <button type="button" className="os-cta" disabled={pending} onClick={onClick}>
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {error ? (
        <p className="os-reader-error" role="alert" style={{ marginTop: "0.5rem" }}>
          {error}
        </p>
      ) : null}
    </span>
  );
}
