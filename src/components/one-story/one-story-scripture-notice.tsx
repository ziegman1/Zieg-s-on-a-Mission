import Link from "next/link";
import {
  ONE_STORY_BSB_ATTRIBUTION,
  ONE_STORY_BSB_ATTRIBUTION_SHORT,
  ONE_STORY_BSB_HOME_URL,
} from "@/lib/one-story/scripture-attribution";

export function OneStoryScriptureNotice({ compact = false }: { compact?: boolean }) {
  return (
    <p className="os-esv-notice os-scripture-notice" role="note">
      {compact ? ONE_STORY_BSB_ATTRIBUTION_SHORT : ONE_STORY_BSB_ATTRIBUTION}{" "}
      <Link href={ONE_STORY_BSB_HOME_URL} target="_blank" rel="noopener noreferrer">
        berean.bible
      </Link>
    </p>
  );
}

/** @deprecated Use OneStoryScriptureNotice */
export const OneStoryEsvNotice = OneStoryScriptureNotice;
