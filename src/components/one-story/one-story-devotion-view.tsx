import Link from "next/link";
import { formatDayNumber, oneStoryDayPath, oneStoryPartPath } from "@/lib/one-story/day-url";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { oneStorySectionLabel } from "@/lib/one-story/section-labels";
import type { OneStoryRenderedSection, OneStoryStructuredContent } from "@/lib/one-story/render";
import type { OneStoryPartRecord } from "@/lib/one-story/types";
import { OneStoryMarkCompletePrototype } from "./one-story-mark-complete-prototype";
import { OneStoryMyResponsePrototype } from "./one-story-my-response-prototype";
import { OneStoryPreviewBanner } from "./one-story-preview-banner";
import { OneStoryReadingSize } from "./one-story-reading-size";
import { OneStoryShareControls } from "./one-story-share-controls";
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
  dayHref?: (day: number) => string;
  partHref?: (slug: string) => string;
  homeHref?: string;
  editHref?: string;
  statusLabel?: string;
  /** Discreet link when part music is available. */
  listenHref?: string | null;
  listenLabel?: string | null;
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
  dayHref = oneStoryDayPath,
  partHref = oneStoryPartPath,
  homeHref = "/one-story",
  editHref,
  statusLabel,
  listenHref = null,
  listenLabel = null,
}: Props) {
  const isPreview = mode === "preview";
  const dayPadded = formatDayNumber(content.dayNumber);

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
              Part {part.partNumber}: {part.title}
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
          <OneStoryShareControls
            path={content.path}
            title={content.title}
            pdfUrl={content.pdfUrl}
            allowShare={!isPreview}
          />
        </div>

        {beforeMyResponse.map(renderSection)}

        {isPreview ? <OneStoryMyResponsePrototype dayLabel={dayPadded} /> : null}

        {afterMyResponse.map(renderSection)}

        {isPreview ? <OneStoryMarkCompletePrototype dayLabel={dayPadded} /> : null}

        <nav className="os-day-nav" aria-label="Adjacent days">
          {prevDay ? (
            <Link href={dayHref(prevDay)} className="os-day-nav-link os-day-nav-prev">
              <span className="os-day-nav-dir">Previous</span>
              <span className="os-day-nav-day">Day {formatDayNumber(prevDay)}</span>
              {prevTitle ? <span className="os-day-nav-title">{prevTitle}</span> : null}
            </Link>
          ) : (
            <span className="os-day-nav-link is-empty" aria-hidden="true" />
          )}
          {nextDay ? (
            <Link href={dayHref(nextDay)} className="os-day-nav-link os-day-nav-next">
              <span className="os-day-nav-dir">Next</span>
              <span className="os-day-nav-day">Day {formatDayNumber(nextDay)}</span>
              {nextTitle ? <span className="os-day-nav-title">{nextTitle}</span> : null}
            </Link>
          ) : (
            <span className="os-day-nav-link is-empty" aria-hidden="true" />
          )}
        </nav>

        <nav className="os-nav" aria-label="Devotion navigation">
          {part ? <Link href={partHref(part.slug)}>Return to part</Link> : null}
          <Link href={homeHref}>ONE STORY home</Link>
          {isPreview ? (
            <Link href="/admin/one-story/preview/journey">My Journey preview</Link>
          ) : null}
        </nav>
      </div>
    </article>
  );
}
