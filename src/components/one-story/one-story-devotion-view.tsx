import Link from "next/link";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import {
  buildOneStoryDayHref,
  buildOneStoryPartHref,
} from "@/lib/one-story/nav-routes";
import { formatPartHeading } from "@/lib/one-story/roman";
import { oneStorySectionLabel } from "@/lib/one-story/section-labels";
import type { JournalEntryView } from "@/lib/one-story/journal/types";
import type { OneStoryRenderedSection, OneStoryStructuredContent } from "@/lib/one-story/render";
import type { OneStorySurface } from "@/lib/one-story/site";
import type { OneStoryPartRecord } from "@/lib/one-story/types";
import { OneStoryBookmarkControl } from "./one-story-bookmark-control";
import { OneStoryEngageDisclosure } from "./one-story-engage-disclosure";
import { OneStoryScriptureNotice } from "./one-story-scripture-notice";
import { OneStoryMarkComplete } from "./one-story-mark-complete";
import { OneStoryMarkCompletePrototype } from "./one-story-mark-complete-prototype";
import { OneStoryMyResponse, type MyResponseMode } from "./one-story-my-response";
import { OneStoryPreviewBanner } from "./one-story-preview-banner";
import { OneStoryReadingSize } from "./one-story-reading-size";
import { OneStoryShareControls } from "./one-story-share-controls";
import {
  isOneStorySubscribeNavEnabled,
  OneStorySubscribeInvite,
} from "./one-story-subscribe-invite";
import "./one-story.css";

export type OneStoryViewMode = "public" | "preview";

type Props = {
  content: OneStoryStructuredContent;
  sections: OneStoryRenderedSection[];
  part: OneStoryPartRecord | null;
  prevDay: number | null;
  nextDay: number | null;
  prevTitle?: string | null;
  nextTitle?: string | null;
  mode?: OneStoryViewMode;
  /** Serializable day URL base (avoids server→client function props). */
  dayBase?: string;
  /** Serializable part URL base. */
  partBase?: string;
  homeHref?: string;
  exploreHref?: string;
  /** Engaging with the Story guide (public or admin preview). */
  engagingHref?: string;
  editHref?: string;
  statusLabel?: string;
  /** Discreet link when part music is available. */
  listenHref?: string | null;
  listenLabel?: string | null;
  /** When set, renders MY RESPONSE between THE RESPONSE and THE PRAYER. */
  myResponse?: {
    devotionId: string;
    mode: MyResponseMode;
    signInHref?: string;
    privacyHref?: string;
    initialEntry?: JournalEntryView | null;
    needsJournalConsent?: boolean;
    needsAgeEligibility?: boolean;
  } | null;
  /** Progress + bookmarks when MY JOURNEY is enabled (or admin preview). */
  personal?: {
    devotionId: string;
    completed: boolean;
    bookmarked: boolean;
    mode: "editor" | "guest" | "preview";
    signInHref?: string;
    progressApiPath?: string;
    bookmarkApiPath?: string;
  } | null;
  /**
   * When false, hide Copy/Share (unpublished / owner-testing draft fixtures).
   * Defaults to true for public published pages; preview mode also disables share.
   */
  allowPublicShare?: boolean;
  surface?: OneStorySurface;
};

export function OneStoryDevotionView({
  content,
  sections,
  part,
  prevDay,
  nextDay,
  prevTitle,
  nextTitle,
  mode = "public",
  dayBase = "/one-story/day",
  partBase = "/one-story/parts",
  homeHref = "/one-story",
  exploreHref = "/one-story/explore",
  engagingHref = "/one-story/engaging-with-the-story",
  editHref,
  statusLabel,
  listenHref = null,
  listenLabel = null,
  myResponse = null,
  personal = null,
  allowPublicShare = true,
  surface = "zoam",
}: Props) {
  const isPreview = mode === "preview";
  const canShare = allowPublicShare && !isPreview;
  const dayPadded = formatDayNumber(content.dayNumber);
  const partIndexHref = part ? buildOneStoryPartHref(partBase, part.slug) : null;
  const prevHref = prevDay != null ? buildOneStoryDayHref(dayBase, prevDay) : null;
  const nextHref = nextDay != null ? buildOneStoryDayHref(dayBase, nextDay) : null;

  const beforeMyResponse: OneStoryRenderedSection[] = [];
  const afterMyResponse: OneStoryRenderedSection[] = [];
  let pastResponse = false;
  for (const section of sections) {
    if (!section.html) continue;
    if (section.key === "response") {
      beforeMyResponse.push(section);
      pastResponse = true;
      continue;
    }
    if (!pastResponse) beforeMyResponse.push(section);
    else afterMyResponse.push(section);
  }

  function renderSection(section: OneStoryRenderedSection) {
    return (
      <section
        key={section.key}
        className={[
          "os-section",
          section.key === "lyrics" ? "os-lyrics" : "",
          section.key === "thought" ? "os-thought" : "",
          section.key === "scripture" ? "os-scripture" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <h2 className="os-section-label">
          {oneStorySectionLabel(section.key, section.label)}
        </h2>
        <div className="os-prose" dangerouslySetInnerHTML={{ __html: section.html }} />
      </section>
    );
  }

  return (
    <article className={`one-story-root ${oneStoryFontVariables}`}>
      {isPreview ? (
        <OneStoryPreviewBanner status={statusLabel} editHref={editHref} />
      ) : null}
      <div className="one-story-shell">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          {part ? (
            <p className="os-devotion-part">
              {formatPartHeading(part.partNumber)}: {part.title}
            </p>
          ) : null}
          <p className="os-devotion-day">Day {dayPadded}</p>
          <h1 className="os-devotion-title">{content.title}</h1>
          {listenHref ? (
            <p className="os-listen-link">
              <Link href={listenHref}>{listenLabel || "Listen to the Song"}</Link>
            </p>
          ) : null}
        </header>

        <div className="os-toolbar os-toolbar-top">
          <OneStoryReadingSize />
          {personal ? (
            <OneStoryBookmarkControl
              devotionId={personal.devotionId}
              initiallyBookmarked={personal.bookmarked}
              mode={personal.mode}
              signInHref={personal.signInHref}
              apiPath={personal.bookmarkApiPath}
            />
          ) : null}
          <OneStoryShareControls
            path={content.path}
            title={content.title}
            pdfUrl={content.pdfUrl}
            allowShare={canShare}
          />
        </div>

        <OneStoryEngageDisclosure guideHref={engagingHref} />

        {beforeMyResponse.map(renderSection)}

        {myResponse ? (
          <OneStoryMyResponse
            devotionId={myResponse.devotionId}
            dayLabel={dayPadded}
            mode={myResponse.mode}
            signInHref={myResponse.signInHref}
            privacyHref={myResponse.privacyHref}
            initialEntry={myResponse.initialEntry}
            needsJournalConsent={myResponse.needsJournalConsent}
            needsAgeEligibility={myResponse.needsAgeEligibility}
          />
        ) : null}

        {afterMyResponse.map(renderSection)}

        {personal && personal.mode !== "guest" ? (
          <OneStoryMarkComplete
            devotionId={personal.devotionId}
            dayLabel={dayPadded}
            initiallyComplete={personal.completed}
            dayBase={dayBase}
            mode={personal.mode === "preview" ? "preview" : "live"}
            apiPath={personal.progressApiPath}
          />
        ) : isPreview && !personal ? (
          <OneStoryMarkCompletePrototype dayLabel={dayPadded} />
        ) : null}

        <nav className="os-day-nav" aria-label="Adjacent days">
          {prevHref && prevDay != null ? (
            <Link href={prevHref} className="os-day-nav-link os-day-nav-prev">
              <span className="os-day-nav-dir">Previous</span>
              <span className="os-day-nav-day">Day {formatDayNumber(prevDay)}</span>
              {prevTitle ? <span className="os-day-nav-title">{prevTitle}</span> : null}
            </Link>
          ) : (
            <span className="os-day-nav-link is-empty" aria-hidden="true" />
          )}
          {nextHref && nextDay != null ? (
            <Link href={nextHref} className="os-day-nav-link os-day-nav-next">
              <span className="os-day-nav-dir">Next</span>
              <span className="os-day-nav-day">Day {formatDayNumber(nextDay)}</span>
              {nextTitle ? <span className="os-day-nav-title">{nextTitle}</span> : null}
            </Link>
          ) : (
            <span className="os-day-nav-link is-empty" aria-hidden="true" />
          )}
        </nav>

        <OneStoryScriptureNotice compact />

        {isOneStorySubscribeNavEnabled() ? (
          <OneStorySubscribeInvite
            surface={surface}
            variant="inline"
            headingLevel="h3"
          />
        ) : null}

        <nav className="os-nav" aria-label="Devotion navigation">
          {partIndexHref ? (
            <Link href={partIndexHref}>Return to part index</Link>
          ) : null}
          <Link href={exploreHref}>Explore the Story</Link>
          <Link href={homeHref}>ONE STORY home</Link>
          {isPreview ? (
            <Link href="/admin/one-story/preview/journey">My Journey preview</Link>
          ) : null}
        </nav>
      </div>
    </article>
  );
}
