import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
}));

import {
  confirmReaderEmailChange,
  requestReaderEmailChange,
} from "@/lib/one-story/account/email-change";
import { deleteReaderAccount } from "@/lib/one-story/account/deletion";
import { buildPersonalDataPackage } from "@/lib/one-story/account/export/data-package";
import { exportJournalForReader, previewJournalExport } from "@/lib/one-story/account/export/service";
import { buildJournalMarkdown } from "@/lib/one-story/account/export/markdown";
import { buildJournalPdf } from "@/lib/one-story/account/export/pdf";
import {
  mockCreateSession,
  mockEnsureProfile,
  mockFindProfileByEmail,
  mockGetProfile,
  mockSetFresh,
  resetOneStoryAccountMockStoreForTests,
} from "@/lib/one-story/account/mock-store";
import {
  getReaderProfile,
  updateReaderDisplayName,
} from "@/lib/one-story/account/profile";
import {
  listReaderSessions,
  revokeOtherReaderSessions,
  revokeReaderSession,
  sessionHasFreshAuth,
} from "@/lib/one-story/account/sessions";
import { clearOneStoryAuthEmailMockOutbox, getOneStoryAuthEmailMockOutbox } from "@/lib/one-story/reader-auth/email";
import { mockJournalListForReader, mockJournalUpsert, resetOneStoryJournalMockStoreForTests } from "@/lib/one-story/journal/mock-store";
import { resetOneStoryJourneyMockStoreForTests } from "@/lib/one-story/journey/mock-store";

const READER = "acct_reader_1";
const SESSION = "acct_session_1";
const OTHER = "acct_session_2";

const CATALOG = [
  {
    id: "d1",
    dayNumber: 1,
    title: "Beginnings",
    partId: "p1",
    partNumber: 1,
    partTitle: "Genesis Light",
    thought: "Consider the first light.",
  },
  {
    id: "d2",
    dayNumber: 2,
    title: "Second Day",
    partId: "p1",
    partNumber: 1,
    partTitle: "Genesis Light",
    thought: null as string | null,
  },
];

describe("ONE STORY account management (mock)", () => {
  beforeEach(() => {
    resetOneStoryAccountMockStoreForTests();
    resetOneStoryJournalMockStoreForTests();
    resetOneStoryJourneyMockStoreForTests();
    clearOneStoryAuthEmailMockOutbox();
    process.env.ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED = "1";
    process.env.ONE_STORY_ACCOUNT_PERSISTENCE_MODE = "mock";
    process.env.ONE_STORY_JOURNAL_ENABLED = "1";
    process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE = "mock";
    process.env.ONE_STORY_EMAIL_DELIVERY_MODE = "mock";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";

    mockEnsureProfile({ id: READER, email: "reader@example.com", name: "Alex" });
    mockCreateSession({ id: SESSION, readerId: READER, userAgentHint: "Safari" });
    mockCreateSession({ id: OTHER, readerId: READER, userAgentHint: "Chrome" });
    mockSetFresh(SESSION, new Date(Date.now() + 10 * 60 * 1000));

    mockJournalUpsert({
      readerId: READER,
      devotionId: "d1",
      plaintext: "First reflection.\n\nSecond paragraph — שלום",
      expectedRevision: null,
    });
    mockJournalUpsert({
      readerId: READER,
      devotionId: "d2",
      plaintext: "Day two notes.",
      expectedRevision: null,
    });
  });

  afterEach(() => {
    resetOneStoryAccountMockStoreForTests();
    resetOneStoryJournalMockStoreForTests();
    resetOneStoryJourneyMockStoreForTests();
    clearOneStoryAuthEmailMockOutbox();
    delete process.env.ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED;
    delete process.env.ONE_STORY_ACCOUNT_PERSISTENCE_MODE;
    delete process.env.ONE_STORY_JOURNAL_ENABLED;
    delete process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE;
    delete process.env.ONE_STORY_EMAIL_DELIVERY_MODE;
    delete process.env.ONE_STORY_PUBLIC_ORIGIN;
  });

  it("updates display name and returns profile", async () => {
    const updated = await updateReaderDisplayName({
      readerId: READER,
      name: "Alex River",
      forceMock: true,
    });
    expect(updated).toEqual({ ok: true, name: "Alex River" });
    const profile = await getReaderProfile({ readerId: READER, forceMock: true });
    expect(profile?.name).toBe("Alex River");
    expect(profile?.email).toBe("reader@example.com");
  });

  it("requires fresh auth for email change and prevents duplicate identities", async () => {
    mockSetFresh(SESSION, new Date(Date.now() - 1000));
    const stale = await requestReaderEmailChange({
      readerId: READER,
      sessionId: SESSION,
      newEmail: "new@example.com",
      forceMock: true,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.status).toBe(401);

    mockSetFresh(SESSION, new Date(Date.now() + 10 * 60 * 1000));
    mockEnsureProfile({ id: "other", email: "taken@example.com" });

    const dup = await requestReaderEmailChange({
      readerId: READER,
      sessionId: SESSION,
      newEmail: "taken@example.com",
      forceMock: true,
    });
    expect(dup.ok).toBe(true); // generic response
    expect(getOneStoryAuthEmailMockOutbox().length).toBe(0);

    const ok = await requestReaderEmailChange({
      readerId: READER,
      sessionId: SESSION,
      newEmail: "fresh@example.com",
      forceMock: true,
    });
    expect(ok.ok).toBe(true);
    const outbox = getOneStoryAuthEmailMockOutbox();
    expect(outbox.length).toBe(1);
    const token = new URL(outbox[0]!.verifyUrl).searchParams.get("token");
    expect(token).toBeTruthy();

    const confirmed = await confirmReaderEmailChange({
      token: token!,
      forceMock: true,
    });
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) {
      expect(confirmed.email).toBe("fresh@example.com");
      expect(confirmed.previousEmail).toBe("reader@example.com");
    }
    expect(mockFindProfileByEmail("fresh@example.com")?.id).toBe(READER);
  });

  it("lists sessions without exposing raw tokens and supports revocation", async () => {
    const sessions = await listReaderSessions({
      readerId: READER,
      currentSessionId: SESSION,
      forceMock: true,
    });
    expect(sessions).toHaveLength(2);
    expect(sessions.every((s) => s.publicId.startsWith("sess_"))).toBe(true);
    expect(sessions.some((s) => s.isCurrent)).toBe(true);

    const other = sessions.find((s) => !s.isCurrent)!;
    const revoked = await revokeReaderSession({
      readerId: READER,
      sessionId: OTHER,
      currentSessionId: SESSION,
      forceMock: true,
    });
    expect(revoked).toEqual({ ok: true, signedOutCurrent: false });

    const others = await revokeOtherReaderSessions({
      readerId: READER,
      currentSessionId: SESSION,
      forceMock: true,
    });
    expect(others.ok).toBe(true);

    // public id must not equal raw session id
    expect(other.publicId).not.toBe(OTHER);
  });

  it("exports markdown/json/pdf with unicode and pagination-safe long text", async () => {
    const long = `${"Reflection line.\n".repeat(80)}Unicode: εἰρήνη 平安`;
    mockJournalUpsert({
      readerId: READER,
      devotionId: "d1",
      plaintext: long,
      expectedRevision: 1,
    });

    const preview = await previewJournalExport({
      readerId: READER,
      scope: { kind: "all" },
      order: "narrative",
      forceMock: true,
      previewCatalog: CATALOG,
    });
    expect(preview?.entryCount).toBeGreaterThanOrEqual(2);

    const md = await exportJournalForReader({
      readerId: READER,
      sessionId: SESSION,
      format: "markdown",
      scope: { kind: "all" },
      order: "narrative",
      displayName: "Alex",
      email: "reader@example.com",
      forceMock: true,
      skipRateLimit: true,
      previewCatalog: CATALOG,
    });
    expect(md.ok).toBe(true);
    if (md.ok) {
      expect(typeof md.body).toBe("string");
      expect(String(md.body)).toContain("MY RESPONSE");
      expect(String(md.body)).toContain("εἰρήνη");
      expect(String(md.body)).toContain("Part 1: Genesis Light");
    }

    const json = await exportJournalForReader({
      readerId: READER,
      sessionId: SESSION,
      format: "json",
      scope: { kind: "part", partId: "p1" },
      order: "chronological",
      displayName: "Alex",
      email: "reader@example.com",
      forceMock: true,
      skipRateLimit: true,
      previewCatalog: CATALOG,
    });
    expect(json.ok).toBe(true);
    if (json.ok) {
      const parsed = JSON.parse(String(json.body)) as {
        schema: string;
        entries: Array<{ myResponse: string }>;
      };
      expect(parsed.schema).toBe("one-story.journal-export");
      expect(parsed.entries.length).toBeGreaterThan(0);
    }

    const pdf = await exportJournalForReader({
      readerId: READER,
      sessionId: SESSION,
      format: "pdf",
      scope: { kind: "dayRange", fromDay: 1, toDay: 2 },
      order: "narrative",
      displayName: "Alex",
      email: "reader@example.com",
      forceMock: true,
      skipRateLimit: true,
      previewCatalog: CATALOG,
    });
    expect(pdf.ok).toBe(true);
    if (pdf.ok) {
      expect(Buffer.isBuffer(pdf.body)).toBe(true);
      const header = (pdf.body as Buffer).subarray(0, 5).toString("utf8");
      expect(header).toBe("%PDF-");
      expect((pdf.body as Buffer).length).toBeGreaterThan(500);
    }

    // unit: markdown builder preserves paragraphs
    const built = buildJournalMarkdown({
      displayName: null,
      exportedAt: new Date("2026-01-01T00:00:00Z"),
      order: "chronological",
      entries: [
        {
          id: "1",
          devotionId: "d1",
          plaintext: "A\n\nB",
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
          dayNumber: 1,
          title: "T",
          thought: null,
          partId: "p1",
          partNumber: 1,
          partTitle: "P",
          devotionAvailable: true,
        },
      ],
    });
    expect(built).toContain("A\n\nB");

    const pdfDoc = await buildJournalPdf({
      displayName: "Alex",
      exportedAt: new Date("2026-01-01T00:00:00Z"),
      order: "narrative",
      entries: [
        {
          id: "1",
          devotionId: "d1",
          plaintext: `Long body ${"x ".repeat(2000)}\nUnicode: εἰρήνη 平安 café`,
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
          dayNumber: 1,
          title: "Long",
          thought: "Thought",
          partId: "p1",
          partNumber: 1,
          partTitle: "Part",
          devotionAvailable: true,
        },
      ],
    });
    expect(pdfDoc.buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdfDoc.buffer.includes(Buffer.from("%%EOF"))).toBe(true);
    // Embedded Unicode font path: must not fall back to ASCII "?" substitution.
    expect(pdfDoc.buffer.includes(Buffer.from("????"))).toBe(false);
    // CJK may be outside Latin-Greek-Cyrillic Noto Sans — warn, do not omit text.
    expect(pdfDoc.fontCoverageWarning).toMatch(/Markdown or JSON/i);
  });

  it("requires fresh auth for full journal and complete data export", async () => {
    mockSetFresh(SESSION, new Date(Date.now() - 1000));
    const denied = await exportJournalForReader({
      readerId: READER,
      sessionId: SESSION,
      format: "json",
      scope: { kind: "all" },
      order: "narrative",
      displayName: null,
      email: null,
      forceMock: true,
      skipRateLimit: true,
      previewCatalog: CATALOG,
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.code).toBe("fresh_auth");

    expect(await sessionHasFreshAuth({ sessionId: SESSION, forceMock: true })).toBe(false);
  });

  it("builds complete personal data package without secrets", async () => {
    mockSetFresh(SESSION, new Date(Date.now() + 60_000));
    const pack = await buildPersonalDataPackage({ readerId: READER, forceMock: true });
    expect(pack.ok).toBe(true);
    if (!pack.ok) return;
    const parsed = JSON.parse(pack.body) as {
      schema: string;
      version: string;
      excluded: string[];
      sessions: Array<{ publicId: string }>;
    };
    expect(parsed.schema).toBe("one-story.personal-data-export");
    expect(parsed.version).toBe("1.0.0");
    expect(parsed.excluded).toContain("encryption keys");
    expect(JSON.stringify(parsed)).not.toContain("ciphertext");
    expect(parsed.sessions[0]?.publicId.startsWith("sess_")).toBe(true);
  });

  it("deletes account data transactionally in mock and invalidates access", async () => {
    mockSetFresh(SESSION, new Date(Date.now() + 60_000));
    const bad = await deleteReaderAccount({
      readerId: READER,
      sessionId: SESSION,
      confirmation: "nope",
      forceMock: true,
    });
    expect(bad.ok).toBe(false);

    const ok = await deleteReaderAccount({
      readerId: READER,
      sessionId: SESSION,
      confirmation: "DELETE",
      forceMock: true,
    });
    expect(ok).toEqual({ ok: true });
    expect(mockGetProfile(READER)).toBeNull();
    expect(mockJournalListForReader(READER)).toHaveLength(0);
  });

  it("fails closed when account management flag is off", async () => {
    delete process.env.ONE_STORY_ACCOUNT_MANAGEMENT_ENABLED;
    const profile = await getReaderProfile({ readerId: READER });
    expect(profile).toBeNull();
    const exportDenied = await exportJournalForReader({
      readerId: READER,
      sessionId: SESSION,
      format: "json",
      scope: { kind: "part", partId: "p1" },
      order: "narrative",
      displayName: null,
      email: null,
    });
    expect(exportDenied.ok).toBe(false);
  });
});
