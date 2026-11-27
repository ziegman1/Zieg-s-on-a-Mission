import Link from "next/link";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import {
  ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES,
  buildOneStoryDayHref,
  buildOneStoryPartHref,
  oneStoryNavRoutesForSurface,
} from "@/lib/one-story/nav-routes";
import type { OneStoryPartMediaView } from "@/lib/one-story/part-media-types";
import { formatPartRomanLabel } from "@/lib/one-story/roman";
import type { OneStorySurface } from "@/lib/one-story/site";
import { getZoamPublicOrigin } from "@/lib/one-story/site";
import { isOneStoryPrelaunch } from "@/lib/one-story/prelaunch";
import { oneStorySubscribeHref } from "@/lib/one-story/site";
import { isOneStorySubscriptionsEnabled } from "@/lib/one-story/subscriptions/config";
import type { OneStoryDevotionRecord, OneStoryPartRecord } from "@/lib/one-story/types";
import { OneStoryCover } from "./one-story-cover";
import { OneStoryEngageInvite } from "./one-story-engage-invite";
import { OneStoryPreviewBanner } from "./one-story-preview-banner";
import type { OneStoryViewMode } from "./one-story-devotion-view";
import "./one-story.css";

type Props = {
  parts: OneStoryPartRecord[];
  beginHref: string | null;
  mode?: OneStoryViewMode;
  surface?: OneStorySurface;
  /** Serializable part URL base (avoids server→client function props). */
  partBase?: string;
  /** Serializable day URL base. */
  dayBase?: string;
  /** Optional featured days shown inside expanded part (published or preview). */
  daysByPartId?: Record<string, Pick<OneStoryDevotionRecord, "id" | "dayNumber" | "title">[]>;
  mediaByPartId?: Record<string, OneStoryPartMediaView>;
};

function OneStoryPrelaunchLanding() {
  const zoamOrigin = getZoamPublicOrigin();

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <header className="os-hero os-prelaunch-hero">
        <h1 className="os-wordmark">ONE STORY</h1>
        <p className="os-hero-kicker">A Journey Through Scripture</p>
        <p className="os-hero-tagline">Before our story began, His already was.</p>
        <p className="os-prelaunch-lead">
          An unfolding journey through the biblical narrative, experienced through original music,
          daily devotions, and personal reflection.
        </p>
        <p className="os-prelaunch-status">The Journey Begins Soon</p>
        <p className="os-hero-sub">One story. One day at a time.</p>
        <p className="os-prelaunch-credit">
          A publication of{" "}
          <a href={zoamOrigin} rel="noopener noreferrer">
            Zieg&apos;s on a Mission
          </a>
          .
        </p>
      </header>
    </div>
  );
}

export function OneStoryLanding({
  parts,
  beginHref,
  mode = "public",
  surface = "zoam",
  partBase,
  dayBase,
  daysByPartId = {},
  mediaByPartId = {},
}: Props) {
  const isPreview = mode === "preview";
  const routes = isPreview
    ? ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES
    : oneStoryNavRoutesForSurface(surface);
  const resolvedPartBase = partBase ?? routes.partBase;
  const resolvedDayBase = dayBase ?? routes.dayBase;

  if (isOneStoryPrelaunch(parts, mode)) {
    return <OneStoryPrelaunchLanding />;
  }

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      {isPreview ? <OneStoryPreviewBanner status="Draft content" /> : null}

      <header className="os-hero">
        <p className="os-hero-kicker">A Journey Through Scripture</p>
        <h1 className="os-wordmark">ONE STORY</h1>
        <p className="os-hero-tagline">Before our story began, His already was.</p>
        {beginHref ? (
          <Link href={beginHref} className="os-cta">
            Begin the Journey
          </Link>
        ) : (
          <p className="os-empty-note" style={{ color: "var(--os-ash)", marginTop: "0.5rem" }}>
            {isPreview
              ? "No devotionals available to preview yet."
              : "Published days will appear here when the journey begins."}
          </p>
        )}
        <p className="os-hero-sub">One story. One day at a time.</p>
      </header>

      <div className="os-landing-body os-intro">
        <p>
          The Bible is not merely a collection of stories about God. It is one unfolding story in
          which we discover who God is, who we are, and how our existence finds its meaning in Him.
        </p>
        <p>
          ONE STORY is an invitation to journey through that narrative, beginning before the
          foundations of the world and following the unfolding purposes of God throughout Scripture.
          Through original music and daily devotions, we explore theological truths that are often
          familiar enough to be overlooked, yet profound enough to transform the way we understand
          God, ourselves, and the world around us.
        </p>
        <p>
          Each devotion invites you to engage with Scripture, wrestle with a thought, reflect on its
          implications, and respond to the One whose story gives meaning to our own.
        </p>
      </div>

      <div className="os-pillars" aria-label="ONE STORY pillars">
        <div className="os-pillar">
          <h3>Hear the Story</h3>
          <p>Original music</p>
        </div>
        <div className="os-pillar">
          <h3>Discover the Depth</h3>
          <p>Daily devotions</p>
        </div>
        <div className="os-pillar">
          <h3>Live the Story</h3>
          <p>Personal response</p>
        </div>
      </div>

      <section className="os-section-block" aria-labelledby="os-parts-heading">
        <h2 id="os-parts-heading" className="os-section-heading">
          The Collection
        </h2>
        {parts.length === 0 ? (
          <p className="os-empty-note">
            {isPreview ? "No parts to preview." : "No published parts yet."}
          </p>
        ) : (
          <div className="os-parts">
            {parts.map((p) => {
              const days = daysByPartId[p.id] ?? [];
              const media = mediaByPartId[p.id];
              const coverSrc = media?.coverSrc ?? p.coverImageUrl;
              return (
                <details key={p.id} className="os-part-item" open={parts.length === 1}>
                  <summary className="os-part-summary">
                    <span className="os-part-summary-meta">{formatPartRomanLabel(p.partNumber)}</span>
                    <span className="os-part-summary-title">{p.title}</span>
                  </summary>
                  <div className="os-part-body">
                    {coverSrc ? (
                      <OneStoryCover
                        src={coverSrc}
                        alt={media?.coverAlt ?? `${p.title} cover artwork`}
                        aspect={media?.coverAspect ?? "auto"}
                        variant="landing"
                      />
                    ) : null}
                    {p.description ? <p className="os-part-desc">{p.description}</p> : null}
                    <p className="os-part-meta-row">
                      {p.songTitle ? <>Song: {p.songTitle} · </> : null}
                      {p.devotionCount != null
                        ? `${p.devotionCount} devotion${p.devotionCount === 1 ? "" : "s"}`
                        : days.length
                          ? `${days.length} devotion${days.length === 1 ? "" : "s"}`
                          : null}
                    </p>
                    <Link
                      href={buildOneStoryPartHref(resolvedPartBase, p.slug)}
                      className="os-cta"
                    >
                      Enter {formatPartRomanLabel(p.partNumber)}
                    </Link>
                    {days.length > 0 ? (
                      <ol className="os-day-index" style={{ marginTop: "1.25rem" }}>
                        {days.slice(0, 8).map((d) => (
                          <li key={d.id}>
                            <Link href={buildOneStoryDayHref(resolvedDayBase, d.dayNumber)}>
                              <span className="os-day-index-num">
                                {formatDayNumber(d.dayNumber)}
                              </span>
                              <span>{d.title}</span>
                            </Link>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </section>

      <OneStoryEngageInvite guideHref={routes.engaging} />

      <aside className="os-subscribe-reserve" aria-label="Daily email journey">
        <h2>Daily Journey</h2>
        {isOneStorySubscriptionsEnabled() ? (
          <>
            <p>
              A free email subscription delivers each devotion in sequence, beginning with Day 001 —
              no account required.
            </p>
            <p style={{ marginTop: "1rem" }}>
              <Link href={oneStorySubscribeHref(surface)} className="os-cta">
                Begin daily email
              </Link>
            </p>
          </>
        ) : (
          <p>
            A free email subscription will deliver each devotion in sequence, beginning with Day 001 —
            no account required. Public enrollment remains disabled until owner activation.
          </p>
        )}
      </aside>

      {!isPreview ? (
        <p className="os-empty-note" style={{ textAlign: "center", marginBottom: "3rem" }}>
          <Link href={routes.home} className="os-inline-home">
            Return to the beginning
          </Link>
        </p>
      ) : null}
    </div>
  );
}
