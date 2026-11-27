import Link from "next/link";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import {
  buildOneStoryPartHref,
  oneStoryNavRoutesForSurface,
} from "@/lib/one-story/nav-routes";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";
import { formatPartRomanLabel } from "@/lib/one-story/roman";
import type { OneStorySurface } from "@/lib/one-story/site";
import type { OneStoryPartRecord } from "@/lib/one-story/types";
import { OneStoryCover } from "./one-story-cover";
import { OneStoryPreviewBanner } from "./one-story-preview-banner";
import type { OneStoryViewMode } from "./one-story-devotion-view";
import "./one-story.css";

export type ExploreCatalogPart = OneStoryPartRecord & {
  /** Published (or preview) devotion count for display. */
  catalogDevotionCount: number;
};

type Props = {
  parts: ExploreCatalogPart[];
  mode?: OneStoryViewMode;
  surface?: OneStorySurface;
  /** Serializable part URL base (avoids server→client function props). */
  partBase?: string;
  homeHref?: string;
  mediaByPartId?: Record<string, OneStoryPartMediaView>;
};

function devotionCountLabel(count: number): string {
  if (count === 1) return "1 daily devotion";
  return `${count} daily devotions`;
}

/**
 * Dedicated Explore the Story publication catalog.
 * Public mode receives only published parts. Preview may include drafts.
 */
export function OneStoryExploreCatalog({
  parts,
  mode = "public",
  surface = "zoam",
  partBase,
  homeHref,
  mediaByPartId = {},
}: Props) {
  const isPreview = mode === "preview";
  const routes = oneStoryNavRoutesForSurface(surface);
  const resolvedPartBase = partBase ?? routes.partBase;
  const home = homeHref ?? routes.home;

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      {isPreview ? <OneStoryPreviewBanner status="Draft content" /> : null}

      <header className="os-explore-hero">
        <p className="os-hero-kicker">ONE STORY</p>
        <h1 className="os-explore-title">Explore the Story</h1>
        <p className="os-explore-tagline">One unfolding story. From eternity to eternity.</p>
        <p className="os-explore-intro">
          Journey through the biblical narrative, one part and one day at a time.
        </p>
      </header>

      <div className="one-story-shell os-explore-body">
        {parts.length === 0 ? (
          <section className="os-explore-empty" aria-labelledby="os-explore-empty-heading">
            <h2 id="os-explore-empty-heading" className="os-explore-empty-title">
              The Journey Begins Soon.
            </h2>
            <p className="os-explore-empty-copy">
              The first part of ONE STORY is being prepared. Soon, you will be able to begin your
              journey through the unfolding story of Scripture.
            </p>
            <p className="os-explore-empty-home">
              <Link href={home}>Return home</Link>
            </p>
          </section>
        ) : (
          <ul className="os-explore-list">
            {parts.map((part) => {
              const media = mediaByPartId[part.id];
              const coverSrc = media?.coverSrc ?? part.coverImageUrl;
              const count = part.catalogDevotionCount;
              return (
                <li key={part.id} className="os-explore-item">
                  <div className="os-explore-item-media">
                    {coverSrc ? (
                      <OneStoryCover
                        src={coverSrc}
                        alt={media?.coverAlt ?? `${part.title} cover artwork`}
                        aspect={media?.coverAspect ?? "auto"}
                        variant="landing"
                      />
                    ) : (
                      <div className="os-explore-cover-fallback" aria-hidden="true">
                        <span className="os-explore-cover-fallback-part">
                          {formatPartRomanLabel(part.partNumber)}
                        </span>
                        <span className="os-explore-cover-fallback-mark">ONE STORY</span>
                      </div>
                    )}
                  </div>
                  <div className="os-explore-item-copy">
                    <p className="os-explore-part-label">{formatPartRomanLabel(part.partNumber)}</p>
                    <h2 className="os-explore-part-title">{part.title}</h2>
                    {part.description ? (
                      <p className="os-explore-part-desc">{part.description}</p>
                    ) : null}
                    <p className="os-explore-part-meta">{devotionCountLabel(count)}</p>
                    <Link
                      href={buildOneStoryPartHref(resolvedPartBase, part.slug)}
                      className="os-cta os-explore-cta"
                    >
                      Explore Part
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <nav className="os-nav" aria-label="Explore navigation">
          <Link href={home}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
