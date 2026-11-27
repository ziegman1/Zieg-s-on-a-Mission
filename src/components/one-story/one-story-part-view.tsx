import Link from "next/link";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import {
  buildOneStoryDayHref,
  oneStoryNavRoutesForSurface,
} from "@/lib/one-story/nav-routes";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";
import type { OneStorySurface } from "@/lib/one-story/site";
import { formatPartRomanLabel } from "@/lib/one-story/roman";
import type { OneStoryDevotionRecord, OneStoryPartRecord } from "@/lib/one-story/types";
import { OneStoryAudioPlayer } from "./one-story-audio-player";
import { OneStoryCover } from "./one-story-cover";
import { OneStoryScriptureNotice } from "./one-story-scripture-notice";
import { OneStoryPreviewBanner } from "./one-story-preview-banner";
import {
  isOneStorySubscribeNavEnabled,
  OneStorySubscribeInvite,
} from "./one-story-subscribe-invite";
import { OneStoryYouTube } from "./one-story-youtube";
import type { OneStoryViewMode } from "./one-story-devotion-view";
import "./one-story.css";

type DayListItem = Pick<OneStoryDevotionRecord, "id" | "dayNumber" | "title">;

type Props = {
  part: OneStoryPartRecord;
  days: DayListItem[];
  beginHref: string | null;
  mode?: OneStoryViewMode;
  surface?: OneStorySurface;
  /** Serializable day URL base (avoids server→client function props). */
  dayBase?: string;
  homeHref?: string;
  exploreHref?: string;
  editHref?: string;
  media?: OneStoryPartMediaView | null;
};

export function OneStoryPartView({
  part,
  days,
  beginHref,
  mode = "public",
  surface = "zoam",
  dayBase,
  homeHref,
  exploreHref,
  editHref,
  media = null,
}: Props) {
  const isPreview = mode === "preview";
  const routes = oneStoryNavRoutesForSurface(surface);
  const resolvedDayBase = dayBase ?? routes.dayBase;
  const home = homeHref ?? routes.home;
  const explore = exploreHref ?? routes.explore;
  const coverSrc = media?.coverSrc ?? part.coverImageUrl;
  const coverAlt = media?.coverAlt ?? `${part.title} cover artwork`;
  const coverAspect = media?.coverAspect ?? "auto";
  const songTitle = media?.songTitle ?? part.songTitle;
  const audioSrc = media?.audioSrc ?? null;
  const youtubeId = media?.youtubeId ?? null;
  const listeningLinks = media?.listeningLinks ?? [];
  const bookPdfUrl = media?.bookPdfUrl ?? null;
  const hasMusic = Boolean(songTitle || audioSrc || youtubeId || part.musicVideoUrl);

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      {isPreview ? (
        <OneStoryPreviewBanner status={part.status} editHref={editHref} />
      ) : null}

      <header className="os-part-hero">
        <div className="os-part-hero-inner">
          <p className="os-wordmark">ONE STORY</p>
          <p className="os-part-number">{formatPartRomanLabel(part.partNumber)}</p>
          <h1 className="os-part-title">{part.title}</h1>

          {coverSrc ? (
            <OneStoryCover
              src={coverSrc}
              alt={coverAlt}
              aspect={coverAspect}
              variant="hero"
            />
          ) : null}

          {part.description ? <p className="os-part-desc-hero">{part.description}</p> : null}

          {part.introduction ? (
            <div className="os-part-intro">{part.introduction}</div>
          ) : null}

          {hasMusic ? (
            <div className="os-music-block" id="music">
              {songTitle && !audioSrc ? <p className="os-song-title">{songTitle}</p> : null}
              {audioSrc ? (
                <OneStoryAudioPlayer
                  src={audioSrc}
                  title={songTitle}
                  listeningLinks={listeningLinks}
                />
              ) : listeningLinks.length > 0 ? (
                <ul className="os-listening-links">
                  {listeningLinks.map((link) => (
                    <li key={`${link.label}-${link.url}`}>
                      <a href={link.url} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {bookPdfUrl ? (
            <p className="os-download-row">
              <a href={bookPdfUrl} className="os-download-link">
                Download complete part PDF
              </a>
            </p>
          ) : null}

          {beginHref ? (
            <Link href={beginHref} className="os-cta">
              Begin the Journey
            </Link>
          ) : (
            <p className="os-empty-note" style={{ color: "var(--os-ash)" }}>
              {isPreview ? "No devotionals in this part yet." : "No published days in this part yet."}
            </p>
          )}
        </div>
      </header>

      <div className="one-story-shell">
        {youtubeId ? <OneStoryYouTube videoId={youtubeId} title={songTitle} /> : null}

        <section aria-labelledby="os-day-index-heading">
          <h2 id="os-day-index-heading" className="os-section-heading">
            Devotional Index
          </h2>
          {days.length === 0 ? (
            <p className="os-empty-note">No days listed yet.</p>
          ) : (
            <ol className="os-day-index">
              {days.map((d) => (
                <li key={d.id}>
                  <Link href={buildOneStoryDayHref(resolvedDayBase, d.dayNumber)}>
                    <span className="os-day-index-num">{formatDayNumber(d.dayNumber)}</span>
                    <span>{d.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <OneStoryScriptureNotice compact />

        {isOneStorySubscribeNavEnabled() ? (
          <OneStorySubscribeInvite surface={surface} variant="prominent" />
        ) : null}

        <nav className="os-nav" aria-label="Part navigation">
          <Link href={explore}>← Explore the Story</Link>
          <Link href={home}>ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
