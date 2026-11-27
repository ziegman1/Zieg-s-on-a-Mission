"use client";

import { useState } from "react";

export function OneStoryShareControls({
  path,
  title,
  pdfUrl,
  allowShare = true,
}: {
  path: string;
  title: string;
  pdfUrl: string | null;
  /** When false (draft preview), do not expose draft URLs — only note future public path. */
  allowShare?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (!allowShare) {
    // Unpublished / owner-testing fixtures: never advertise restricted or future URLs.
    // Published pages pass allowShare=true and use the canonical public path.
    if (pdfUrl) {
      return (
        <div className="os-share-row">
          <a href={pdfUrl} target="_blank" rel="noreferrer">
            Preview PDF
          </a>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="os-share-row">
      <button type="button" onClick={() => void copyLink()}>
        {copied ? "Link copied" : "Copy permanent link"}
      </button>
      <button
        type="button"
        onClick={() => {
          const url = `${window.location.origin}${path}`;
          const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;
          window.open(intent, "_blank", "noopener,noreferrer");
        }}
      >
        Share
      </button>
      {pdfUrl ? (
        <a href={pdfUrl} target="_blank" rel="noreferrer">
          Download PDF
        </a>
      ) : null}
    </div>
  );
}
