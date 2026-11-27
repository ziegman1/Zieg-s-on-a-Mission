import "server-only";

import { createId } from "@/lib/one-story/journal/id";
import { prisma } from "@/lib/db";
import {
  getActiveJournalKeyVersion,
  getJournalEncryptionConfigError,
  getJournalEncryptionKeyMaterial,
  getOneStoryJournalPersistenceMode,
  isOneStoryJournalEnabled,
  ONE_STORY_JOURNAL_MAX_CHARS,
} from "@/lib/one-story/journal/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  decryptJournalCiphertext,
  encryptJournalPlaintext,
} from "@/lib/one-story/journal/crypto";
import {
  mockJournalDelete,
  mockJournalGet,
  mockJournalListForReader,
  mockJournalUpsert,
} from "@/lib/one-story/journal/mock-store";
import type {
  JournalDeleteResult,
  JournalEntryView,
  JournalSaveResult,
} from "@/lib/one-story/journal/types";

function toView(
  row: {
    id: string;
    devotionId: string;
    plaintext: string;
    revision: number;
    createdAt: Date;
    updatedAt: Date;
  },
  simulated: boolean,
): JournalEntryView {
  return {
    id: row.id,
    devotionId: row.devotionId,
    plaintext: row.plaintext,
    revision: row.revision,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    simulated,
  };
}

async function assertPublishedDevotion(devotionId: string): Promise<boolean> {
  const row = await prisma.oneStoryDevotion.findFirst({
    where: {
      id: devotionId,
      status: "PUBLISHED",
      part: { status: "PUBLISHED" },
    },
    select: { id: true },
  });
  return Boolean(row);
}

/**
 * Load a journal entry for the authenticated reader (server session identity only).
 */
export async function getJournalEntryForReader(input: {
  readerId: string;
  devotionId: string;
  /** Admin preview / local mock bypasses published check. */
  allowUnpublished?: boolean;
  forceMock?: boolean;
}): Promise<JournalEntryView | null> {
  if (!isOneStoryJournalEnabled() && !input.forceMock) return null;

  const mode = getOneStoryJournalPersistenceMode();
  if (!input.forceMock) {
    const cfg = getJournalEncryptionConfigError();
    if (cfg) return null;
  }
  const useMock = shouldUseMockPersistence(input.forceMock, mode);

  if (useMock) {
    const row = mockJournalGet(input.readerId, input.devotionId);
    return row ? toView(row, true) : null;
  }

  const configError = getJournalEncryptionConfigError();
  if (configError) return null;

  if (!input.allowUnpublished) {
    const ok = await assertPublishedDevotion(input.devotionId);
    if (!ok) return null;
  }

  const row = await prisma.oneStoryJournalEntry.findUnique({
    where: {
      readerId_devotionId: {
        readerId: input.readerId,
        devotionId: input.devotionId,
      },
    },
  });
  if (!row) return null;

  const key = getJournalEncryptionKeyMaterial(row.keyVersion);
  if (!key) return null;

  try {
    const plaintext = decryptJournalCiphertext({
      ciphertext: Buffer.from(row.ciphertext),
      nonce: Buffer.from(row.nonce),
      authTag: Buffer.from(row.authTag),
      key,
      keyVersion: row.keyVersion,
      readerId: row.readerId,
      devotionId: row.devotionId,
      entryId: row.id,
    });
    return toView(
      {
        id: row.id,
        devotionId: row.devotionId,
        plaintext,
        revision: row.revision,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
      false,
    );
  } catch {
    // Tamper / wrong key — fail closed without leaking details.
    return null;
  }
}

/**
 * Upsert journal plaintext with optimistic concurrency (`expectedRevision`).
 * Use `expectedRevision: 0` or `null` for first create (null = create-or-overwrite careful:
 * null means "create if missing, else require match of current" — we use:
 * - null/undefined on first load save when revision unknown from client as 0 for create
 * - client always sends expectedRevision from last known server revision
 */
export async function saveJournalEntryForReader(input: {
  readerId: string;
  devotionId: string;
  plaintext: string;
  expectedRevision: number;
  allowUnpublished?: boolean;
  forceMock?: boolean;
}): Promise<JournalSaveResult> {
  if (!isOneStoryJournalEnabled() && !input.forceMock) {
    return {
      ok: false,
      error: "Journaling is not available.",
      status: 503,
      code: "disabled",
    };
  }

  // Explicit journal consent required before creating or updating journal content.
  // Deletion remains available after withdrawal via deleteJournalEntryForReader.
  // Empty plaintext saves still require active consent (use DELETE after withdrawal).
  // forceMock (unit/admin preview) skips DB consent lookup.
  if (!input.forceMock) {
    const {
      getReaderJournalConsentState,
      JOURNAL_CONSENT_REQUIRED_CODE,
      JOURNAL_CONSENT_REQUIRED_MESSAGE,
    } = await import("@/lib/one-story/privacy/journal-consent");
    const consent = await getReaderJournalConsentState(input.readerId);
    if (!consent.hasActiveConsent) {
      return {
        ok: false,
        error: JOURNAL_CONSENT_REQUIRED_MESSAGE,
        status: 403,
        code: JOURNAL_CONSENT_REQUIRED_CODE,
      };
    }
  }

  if (input.plaintext.length > ONE_STORY_JOURNAL_MAX_CHARS) {
    return {
      ok: false,
      error: "This response is too long.",
      status: 400,
      code: "invalid",
    };
  }

  const mode = getOneStoryJournalPersistenceMode();
  const useMock = shouldUseMockPersistence(input.forceMock, mode);

  if (useMock) {
    // Empty plaintext → delete
    if (!input.plaintext.trim()) {
      mockJournalDelete(input.readerId, input.devotionId);
      return {
        ok: true,
        entry: {
          id: "",
          devotionId: input.devotionId,
          plaintext: "",
          revision: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          simulated: true,
        },
      };
    }
    const result = mockJournalUpsert({
      readerId: input.readerId,
      devotionId: input.devotionId,
      plaintext: input.plaintext,
      expectedRevision: input.expectedRevision,
    });
    if (!result.ok) {
      return {
        ok: false,
        error:
          "This response was updated elsewhere. Your current writing is still available to review.",
        status: 409,
        code: "conflict",
        current: toView(result.row, true),
      };
    }
    return { ok: true, entry: toView(result.row, true) };
  }

  const configError = getJournalEncryptionConfigError();
  if (configError) {
    return { ok: false, error: configError, status: 503, code: "unavailable" };
  }

  if (!input.allowUnpublished) {
    const ok = await assertPublishedDevotion(input.devotionId);
    if (!ok) {
      return {
        ok: false,
        error: "Journaling is only available for published devotionals.",
        status: 403,
        code: "forbidden",
      };
    }
  }

  const keyVersion = getActiveJournalKeyVersion();
  const key = getJournalEncryptionKeyMaterial(keyVersion);
  if (!key) {
    return {
      ok: false,
      error: "Journal encryption is not configured.",
      status: 503,
      code: "unavailable",
    };
  }

  const existing = await prisma.oneStoryJournalEntry.findUnique({
    where: {
      readerId_devotionId: {
        readerId: input.readerId,
        devotionId: input.devotionId,
      },
    },
  });

  if (!input.plaintext.trim()) {
    if (existing) {
      if (input.expectedRevision !== existing.revision) {
        const current = await getJournalEntryForReader({
          readerId: input.readerId,
          devotionId: input.devotionId,
          allowUnpublished: input.allowUnpublished,
        });
        return {
          ok: false,
          error: "This response was updated elsewhere. Your current writing is still available to review.",
          status: 409,
          code: "conflict",
          current,
        };
      }
      await prisma.oneStoryJournalEntry.delete({ where: { id: existing.id } });
    }
    return {
      ok: true,
      entry: {
        id: "",
        devotionId: input.devotionId,
        plaintext: "",
        revision: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        simulated: false,
      },
    };
  }

  if (!existing) {
    if (input.expectedRevision !== 0) {
      return {
        ok: false,
        error: "This response was updated elsewhere. Your current writing is still available to review.",
        status: 409,
        code: "conflict",
        current: null,
      };
    }
    const entryId = createId();
    const enc = encryptJournalPlaintext({
      plaintext: input.plaintext,
      key,
      keyVersion,
      readerId: input.readerId,
      devotionId: input.devotionId,
      entryId,
    });
    try {
      const row = await prisma.oneStoryJournalEntry.create({
        data: {
          id: entryId,
          readerId: input.readerId,
          devotionId: input.devotionId,
          ciphertext: new Uint8Array(enc.ciphertext),
          nonce: new Uint8Array(enc.nonce),
          authTag: new Uint8Array(enc.authTag),
          keyVersion: enc.keyVersion,
          revision: 1,
        },
      });
      return {
        ok: true,
        entry: toView(
          {
            id: row.id,
            devotionId: row.devotionId,
            plaintext: input.plaintext,
            revision: row.revision,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          },
          false,
        ),
      };
    } catch {
      return {
        ok: false,
        error: "Unable to save right now.",
        status: 503,
        code: "unavailable",
      };
    }
  }

  if (input.expectedRevision !== existing.revision) {
    const current = await getJournalEntryForReader({
      readerId: input.readerId,
      devotionId: input.devotionId,
      allowUnpublished: input.allowUnpublished,
    });
    return {
      ok: false,
      error: "This response was updated elsewhere. Your current writing is still available to review.",
      status: 409,
      code: "conflict",
      current,
    };
  }

  const enc = encryptJournalPlaintext({
    plaintext: input.plaintext,
    key,
    keyVersion,
    readerId: input.readerId,
    devotionId: input.devotionId,
    entryId: existing.id,
  });

  const updated = await prisma.oneStoryJournalEntry.updateMany({
    where: {
      id: existing.id,
      readerId: input.readerId,
      revision: input.expectedRevision,
    },
    data: {
      ciphertext: new Uint8Array(enc.ciphertext),
      nonce: new Uint8Array(enc.nonce),
      authTag: new Uint8Array(enc.authTag),
      keyVersion: enc.keyVersion,
      revision: { increment: 1 },
    },
  });

  if (updated.count !== 1) {
    const current = await getJournalEntryForReader({
      readerId: input.readerId,
      devotionId: input.devotionId,
      allowUnpublished: input.allowUnpublished,
    });
    return {
      ok: false,
      error: "This response was updated elsewhere. Your current writing is still available to review.",
      status: 409,
      code: "conflict",
      current,
    };
  }

  const row = await prisma.oneStoryJournalEntry.findUniqueOrThrow({
    where: { id: existing.id },
  });
  return {
    ok: true,
    entry: toView(
      {
        id: row.id,
        devotionId: row.devotionId,
        plaintext: input.plaintext,
        revision: row.revision,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
      false,
    ),
  };
}

export async function deleteJournalEntryForReader(input: {
  readerId: string;
  devotionId: string;
  forceMock?: boolean;
  /** Accepted for owner-testing API symmetry; delete is keyed by reader+devotion only. */
  allowUnpublished?: boolean;
}): Promise<JournalDeleteResult> {
  if (!isOneStoryJournalEnabled() && !input.forceMock) {
    return {
      ok: false,
      error: "Journaling is not available.",
      status: 503,
      code: "disabled",
    };
  }

  const mode = getOneStoryJournalPersistenceMode();
  const useMock = shouldUseMockPersistence(input.forceMock, mode);

  if (useMock) {
    mockJournalDelete(input.readerId, input.devotionId);
    return { ok: true };
  }

  const result = await prisma.oneStoryJournalEntry.deleteMany({
    where: { readerId: input.readerId, devotionId: input.devotionId },
  });
  if (result.count === 0) {
    return { ok: false, error: "Nothing to delete.", status: 404, code: "not_found" };
  }
  return { ok: true };
}

/**
 * Future MY JOURNEY helper — returns decrypted entries for one reader only.
 * Encrypted search: no plaintext DB indexes; search must decrypt in-process or use
 * future blind/indexable encryption (documented in FUTURE_READER_ACCOUNTS / 4C docs).
 */
export async function listJournalEntriesForReader(input: {
  readerId: string;
  forceMock?: boolean;
  limit?: number;
  /** Allow higher caps for authenticated owner export (still bounded). */
  forExport?: boolean;
}): Promise<JournalEntryView[]> {
  if (!isOneStoryJournalEnabled() && !input.forceMock) return [];
  const mode = getOneStoryJournalPersistenceMode();
  const useMock = shouldUseMockPersistence(input.forceMock, mode);
  const hardCap = input.forExport ? 2_000 : 500;
  const limit = Math.min(input.limit ?? 100, hardCap);

  if (useMock) {
    return mockJournalListForReader(input.readerId)
      .slice(0, limit)
      .map((r) => toView(r, true));
  }

  const rows = await prisma.oneStoryJournalEntry.findMany({
    where: { readerId: input.readerId },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });

  const out: JournalEntryView[] = [];
  for (const row of rows) {
    const key = getJournalEncryptionKeyMaterial(row.keyVersion);
    if (!key) continue;
    try {
      const plaintext = decryptJournalCiphertext({
        ciphertext: Buffer.from(row.ciphertext),
        nonce: Buffer.from(row.nonce),
        authTag: Buffer.from(row.authTag),
        key,
        keyVersion: row.keyVersion,
        readerId: row.readerId,
        devotionId: row.devotionId,
        entryId: row.id,
      });
      out.push(
        toView(
          {
            id: row.id,
            devotionId: row.devotionId,
            plaintext,
            revision: row.revision,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          },
          false,
        ),
      );
    } catch {
      /* skip undecryptable */
    }
  }
  return out;
}
