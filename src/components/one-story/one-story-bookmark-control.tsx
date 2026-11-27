"use client";

import Link from "next/link";
import { useState } from "react";

type Props = {
  devotionId: string;
  initiallyBookmarked: boolean;
  mode: "editor" | "guest" | "preview";
  signInHref?: string;
  apiPath?: string;
};

export function OneStoryBookmarkControl({
  devotionId,
  initiallyBookmarked,
  mode,
  signInHref = "/one-story/sign-in",
  apiPath = "/api/one-story/journey/bookmarks",
}: Props) {
  const [bookmarked, setBookmarked] = useState(initiallyBookmarked);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (mode === "guest") {
    return (
      <p className="os-bookmark-guest os-font-ui">
        <Link href={signInHref} className="os-inline-home">
          Sign in to save this day
        </Link>
      </p>
    );
  }

  async function toggle() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(apiPath, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ devotionId, bookmarked: !bookmarked }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        bookmarked?: boolean;
      };
      if (!res.ok) {
        setError(data.error || "Unable to update bookmark.");
        setPending(false);
        return;
      }
      setBookmarked(Boolean(data.bookmarked));
    } catch {
      setError("Unable to update bookmark.");
    }
    setPending(false);
  }

  return (
    <div className="os-bookmark-control">
      <button
        type="button"
        className={`os-bookmark-btn os-font-ui${bookmarked ? " is-on" : ""}`}
        aria-pressed={bookmarked}
        disabled={pending}
        onClick={toggle}
        title={bookmarked ? "Remove bookmark" : "Bookmark this day"}
      >
        {bookmarked ? "Bookmarked" : "Bookmark"}
      </button>
      {mode === "preview" ? (
        <span className="os-prototype-badge os-font-ui"> Simulated</span>
      ) : null}
      {error ? <p className="os-reader-error">{error}</p> : null}
    </div>
  );
}
