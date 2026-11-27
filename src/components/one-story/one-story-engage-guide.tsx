import Link from "next/link";
import { ONE_STORY_ENGAGE_GUIDE } from "@/lib/one-story/engaging-with-the-story";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { OneStoryPreviewBanner } from "./one-story-preview-banner";
import type { OneStoryViewMode } from "./one-story-devotion-view";
import "./one-story.css";

type Props = {
  mode?: OneStoryViewMode;
  homeHref: string;
  exploreHref?: string;
};

/**
 * Full Engaging with the Story reader guide — book-like editorial layout.
 */
export function OneStoryEngageGuide({
  mode = "public",
  homeHref,
  exploreHref,
}: Props) {
  const guide = ONE_STORY_ENGAGE_GUIDE;
  const isPreview = mode === "preview";

  return (
    <article className={`one-story-root ${oneStoryFontVariables}`}>
      {isPreview ? (
        <OneStoryPreviewBanner status="Reader guide preview" />
      ) : null}

      <header className="os-engage-hero">
        <p className="os-hero-kicker">ONE STORY</p>
        <h1 className="os-engage-title">{guide.title}</h1>
        <p className="os-engage-tagline">{guide.tagline}</p>
      </header>

      <div className="one-story-shell os-engage-body">
        <div className="os-engage-intro">
          {guide.introduction.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
        </div>

        <div className="os-engage-elements">
          {guide.elements.map((el) => (
            <section
              key={el.key}
              className="os-engage-element"
              aria-labelledby={`os-engage-${el.key}`}
            >
              <h2 id={`os-engage-${el.key}`} className="os-engage-element-name">
                {el.name}
              </h2>
              <p className="os-engage-element-purpose">{el.purpose}</p>
              <p className="os-engage-element-body">{el.body}</p>
            </section>
          ))}
        </div>

        <footer className="os-engage-closing" aria-label="Closing">
          <p className="os-engage-closing-statement">{guide.closingStatement}</p>
          <p className="os-engage-closing-tagline">{guide.closingTagline}</p>
        </footer>

        <nav className="os-nav" aria-label="Reader guide navigation">
          {exploreHref ? <Link href={exploreHref}>Explore the Story</Link> : null}
          <Link href={homeHref}>← ONE STORY home</Link>
        </nav>
      </div>
    </article>
  );
}
