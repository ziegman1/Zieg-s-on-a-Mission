import "server-only";

import { mockClearJournalReader } from "@/lib/one-story/journal/mock-store";
import { mockClearJourneyReader } from "@/lib/one-story/journey/mock-store";
import { ONE_STORY_INTERACTIVE_PREVIEW_READER_ID } from "@/lib/one-story/preview/constants";

/**
 * Clear only the interactive preview reader's mock journal/progress/bookmarks.
 * Leaves fictional scenario reader data and production DB untouched.
 */
export function resetInteractivePreviewReader(
  readerId: string = ONE_STORY_INTERACTIVE_PREVIEW_READER_ID,
): void {
  mockClearJournalReader(readerId);
  mockClearJourneyReader(readerId);
}
