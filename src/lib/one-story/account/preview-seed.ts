import "server-only";

import {
  mockCreateSession,
  mockEnsureProfile,
  mockSetFresh,
  resetOneStoryAccountMockStoreForTests,
} from "@/lib/one-story/account/mock-store";
import { mockClearJournalReader, mockJournalUpsert } from "@/lib/one-story/journal/mock-store";
import {
  mockAddBookmark,
  mockClearJourneyReader,
  mockSetCompleted,
} from "@/lib/one-story/journey/mock-store";

export const ACCOUNT_PREVIEW_READER_ID = "preview_account_reader";
export const ACCOUNT_PREVIEW_SESSION_ID = "preview_account_session_current";

export const ACCOUNT_PREVIEW_CATALOG = [
  {
    id: "preview_acct_dev_1",
    dayNumber: 1,
    title: "Before the Beginning",
    partId: "preview_acct_part_1",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
    thought: "Where do you find yourself before the story opens?",
  },
  {
    id: "preview_acct_dev_2",
    dayNumber: 2,
    title: "The First Word",
    partId: "preview_acct_part_1",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
    thought: "What word still echoes?",
  },
  {
    id: "preview_acct_dev_3",
    dayNumber: 40,
    title: "A Quiet Shore",
    partId: "preview_acct_part_2",
    partNumber: 2,
    partTitle: "THE WATERS",
    thought: null as string | null,
  },
];

export type AccountPreviewScenario =
  | "default"
  | "empty"
  | "large"
  | "export-failure"
  | "expired-session";

/**
 * Seed fictional account/journal/journey data for admin preview.
 * Never writes to the shared production database.
 */
export function seedAccountPreviewScenario(scenario: AccountPreviewScenario): {
  sessionId: string;
  fresh: boolean;
} {
  resetOneStoryAccountMockStoreForTests();
  // Do not wipe interactive devotion/journey preview activity.
  mockClearJournalReader(ACCOUNT_PREVIEW_READER_ID);
  mockClearJourneyReader(ACCOUNT_PREVIEW_READER_ID);

  mockEnsureProfile({
    id: ACCOUNT_PREVIEW_READER_ID,
    email: "reader.preview@example.local",
    name: "Jordan River",
  });

  const current = mockCreateSession({
    id: ACCOUNT_PREVIEW_SESSION_ID,
    readerId: ACCOUNT_PREVIEW_READER_ID,
    userAgentHint: "Safari on macOS",
  });
  mockCreateSession({
    id: "preview_account_session_other",
    readerId: ACCOUNT_PREVIEW_READER_ID,
    userAgentHint: "Chrome on iPhone",
  });

  if (scenario === "expired-session") {
    mockSetFresh(current.id, new Date(Date.now() - 60_000));
  } else {
    mockSetFresh(current.id, new Date(Date.now() + 15 * 60 * 1000));
  }

  if (scenario === "empty") {
    return { sessionId: current.id, fresh: true };
  }

  const entries =
    scenario === "large"
      ? Array.from({ length: 48 }, (_, i) => ({
          devotionId: `preview_large_${i + 1}`,
          plaintext: `Reflection ${i + 1}.\n\nA longer paragraph with Unicode — שלום · εἰρήνη · 平安 — and intentional line breaks.\n\n${"Still listening. ".repeat(i % 5 === 0 ? 40 : 2)}`,
        }))
      : [
          {
            devotionId: ACCOUNT_PREVIEW_CATALOG[0]!.id,
            plaintext:
              "I am learning to begin again.\n\nThe quiet feels unfamiliar, but not empty.",
          },
          {
            devotionId: ACCOUNT_PREVIEW_CATALOG[1]!.id,
            plaintext: "The first word I notice is mercy.",
          },
          {
            devotionId: ACCOUNT_PREVIEW_CATALOG[2]!.id,
            plaintext: "Near the water I remember why I came.",
          },
        ];

  for (const e of entries) {
    mockJournalUpsert({
      readerId: ACCOUNT_PREVIEW_READER_ID,
      devotionId: e.devotionId,
      plaintext: e.plaintext,
      expectedRevision: null,
    });
  }

  mockSetCompleted(ACCOUNT_PREVIEW_READER_ID, ACCOUNT_PREVIEW_CATALOG[0]!.id, true);
  mockAddBookmark(ACCOUNT_PREVIEW_READER_ID, ACCOUNT_PREVIEW_CATALOG[1]!.id);

  return {
    sessionId: current.id,
    fresh: scenario !== "expired-session",
  };
}
