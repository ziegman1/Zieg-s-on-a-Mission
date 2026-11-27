import "server-only";

import {
  ONE_STORY_EXPORT_RATE_LIMIT,
  ONE_STORY_EXPORT_RATE_WINDOW_MS,
} from "@/lib/one-story/account/config";
import { checkReaderAuthRateLimit } from "@/lib/one-story/reader-auth/rate-limit";

export async function checkJournalExportRateLimit(readerId: string) {
  return checkReaderAuthRateLimit({
    key: `os_export:${readerId}`,
    limit: ONE_STORY_EXPORT_RATE_LIMIT,
    windowMs: ONE_STORY_EXPORT_RATE_WINDOW_MS,
  });
}

export async function checkPersonalDataExportRateLimit(readerId: string) {
  return checkReaderAuthRateLimit({
    key: `os_data_export:${readerId}`,
    limit: Math.max(2, Math.floor(ONE_STORY_EXPORT_RATE_LIMIT / 2)),
    windowMs: ONE_STORY_EXPORT_RATE_WINDOW_MS,
  });
}

export async function checkAccountDeletionRateLimit(readerId: string) {
  return checkReaderAuthRateLimit({
    key: `os_delete:${readerId}`,
    limit: 3,
    windowMs: ONE_STORY_EXPORT_RATE_WINDOW_MS,
  });
}
