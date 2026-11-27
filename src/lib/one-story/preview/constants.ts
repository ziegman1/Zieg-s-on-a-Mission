/**
 * Shared admin-preview simulated reader identity.
 * Journal, progress, bookmarks, and MY JOURNEY interactive preview must use the same id.
 * Never a real OneStoryReader row; never written to production tables.
 */
export const ONE_STORY_INTERACTIVE_PREVIEW_READER_ID =
  "preview_reader_local_only";

/**
 * Separate mock reader for fictional dashboard scenarios so scenario seeding
 * cannot wipe the integrated interactive preview session.
 */
export const ONE_STORY_SCENARIO_PREVIEW_READER_ID = "preview_scenario_reader";
