"use client";

import { useState } from "react";
import { youtubeEmbedUrl, youtubePosterUrl } from "@/lib/one-story/youtube";

type Props = {
  videoId: string;
  title?: string | null;
};

/**
 * Lazy YouTube facade — no third-party iframe until the reader opts in.
 */
export function OneStoryYouTube({ videoId, title }: Props) {
  const [active, setActive] = useState(false);
  const label = title?.trim() || "ONE STORY music video";

  return (
    <div className="os-video">
      <h2 className="os-section-heading">Music Video</h2>
      <div className="os-video-frame">
        {active ? (
          <iframe
            src={youtubeEmbedUrl(videoId)}
            title={label}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            className="os-video-facade"
            onClick={() => setActive(true)}
            aria-label={`Load video: ${label}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={youtubePosterUrl(videoId)} alt="" className="os-video-poster" />
            <span className="os-video-play-hint">Play video</span>
          </button>
        )}
      </div>
    </div>
  );
}
