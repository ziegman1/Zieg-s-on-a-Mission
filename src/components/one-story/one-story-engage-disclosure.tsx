"use client";

import Link from "next/link";
import { ONE_STORY_ENGAGE_GUIDE } from "@/lib/one-story/engaging-with-the-story";

type Props = {
  /** Full guide href for the current surface (public or admin preview). */
  guideHref: string;
};

/**
 * Collapsed-by-default in-devotion guide. Pure disclosure — no persistence.
 */
export function OneStoryEngageDisclosure({ guideHref }: Props) {
  const guide = ONE_STORY_ENGAGE_GUIDE;

  return (
    <details className="os-engage-disclosure os-font-ui">
      <summary className="os-engage-disclosure-summary">
        {guide.disclosure.summaryLabel}
      </summary>
      <div className="os-engage-disclosure-panel">
        <ul className="os-engage-disclosure-list">
          {guide.elements.map((el) => (
            <li key={el.key}>
              <span className="os-engage-disclosure-name">{el.name}</span>
              <span className="os-engage-disclosure-purpose"> — {el.purpose}</span>
            </li>
          ))}
        </ul>
        <p className="os-engage-disclosure-link">
          <Link href={guideHref}>{guide.disclosure.completeGuideLabel}</Link>
        </p>
      </div>
    </details>
  );
}
