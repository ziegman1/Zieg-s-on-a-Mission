import { afterEach, describe, expect, it } from "vitest";
import {
  getJournalEncryptionConfigError,
  getJournalEncryptionKeyMaterial,
  isOneStoryJournalEnabled,
} from "./config";

describe("ONE STORY journal config", () => {
  afterEach(() => {
    delete process.env.ONE_STORY_JOURNAL_ENABLED;
    delete process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE;
    delete process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY;
    delete process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1;
    delete process.env.ONE_STORY_JOURNAL_ACTIVE_KEY_VERSION;
  });

  it("stays disabled by default", () => {
    expect(isOneStoryJournalEnabled()).toBe(false);
  });

  it("accepts a 32-byte base64url key", () => {
    const key = Buffer.alloc(32, 9).toString("base64url");
    process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1 = key;
    expect(getJournalEncryptionKeyMaterial(1)?.length).toBe(32);
  });

  it("rejects undersized key material", () => {
    process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1 = Buffer.alloc(16).toString("base64url");
    expect(getJournalEncryptionKeyMaterial(1)).toBeNull();
  });

  it("requires key in database mode when enabled", () => {
    process.env.ONE_STORY_JOURNAL_ENABLED = "1";
    process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE = "database";
    expect(getJournalEncryptionConfigError()).toMatch(/ENCRYPTION_KEY/);
  });
});
