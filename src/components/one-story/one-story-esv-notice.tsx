import {
  ONE_STORY_ESV_COPYRIGHT_NOTICE,
  ONE_STORY_ESV_COPYRIGHT_SHORT,
} from "@/lib/one-story/esv-attribution";

export function OneStoryEsvNotice({ compact = false }: { compact?: boolean }) {
  return (
    <p className="os-esv-notice" role="note">
      {compact ? ONE_STORY_ESV_COPYRIGHT_SHORT : ONE_STORY_ESV_COPYRIGHT_NOTICE}
    </p>
  );
}
