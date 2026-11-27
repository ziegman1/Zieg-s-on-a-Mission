/**
 * @deprecated ESV is no longer the ONE STORY default translation.
 * Re-exports BSB attribution helpers for any residual imports.
 */
export {
  ONE_STORY_DEFAULT_SCRIPTURE_TRANSLATION as ONE_STORY_ESV_TRANSLATION,
  ONE_STORY_BSB_ATTRIBUTION as ONE_STORY_ESV_COPYRIGHT_NOTICE,
  ONE_STORY_BSB_ATTRIBUTION_SHORT as ONE_STORY_ESV_COPYRIGHT_SHORT,
} from "@/lib/one-story/scripture-attribution";
