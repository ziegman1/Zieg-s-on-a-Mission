import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buffersEqual,
  decryptJournalCiphertext,
  encryptJournalPlaintext,
} from "./crypto";

const key = randomBytes(32);
const key2 = randomBytes(32);

describe("ONE STORY journal AES-256-GCM", () => {
  it("round-trips plaintext with AAD binding", () => {
    const enc = encryptJournalPlaintext({
      plaintext: "A quiet word of thanks.",
      key,
      keyVersion: 1,
      readerId: "reader_1",
      devotionId: "dev_1",
      entryId: "entry_1",
    });
    expect(enc.nonce.length).toBe(12);
    expect(enc.authTag.length).toBe(16);
    expect(enc.ciphertext.includes(Buffer.from("thanks"))).toBe(false);

    const plain = decryptJournalCiphertext({
      ...enc,
      key,
      readerId: "reader_1",
      devotionId: "dev_1",
      entryId: "entry_1",
    });
    expect(plain).toBe("A quiet word of thanks.");
  });

  it("uses a unique nonce every encryption", () => {
    const a = encryptJournalPlaintext({
      plaintext: "same",
      key,
      keyVersion: 1,
      readerId: "r",
      devotionId: "d",
      entryId: "e",
    });
    const b = encryptJournalPlaintext({
      plaintext: "same",
      key,
      keyVersion: 1,
      readerId: "r",
      devotionId: "d",
      entryId: "e",
    });
    expect(buffersEqual(a.nonce, b.nonce)).toBe(false);
  });

  it("rejects tampered ciphertext", () => {
    const enc = encryptJournalPlaintext({
      plaintext: "secret",
      key,
      keyVersion: 1,
      readerId: "r",
      devotionId: "d",
      entryId: "e",
    });
    enc.ciphertext[0] = enc.ciphertext[0]! ^ 0xff;
    expect(() =>
      decryptJournalCiphertext({
        ...enc,
        key,
        readerId: "r",
        devotionId: "d",
        entryId: "e",
      }),
    ).toThrow();
  });

  it("rejects incorrect encryption key", () => {
    const enc = encryptJournalPlaintext({
      plaintext: "secret",
      key,
      keyVersion: 1,
      readerId: "r",
      devotionId: "d",
      entryId: "e",
    });
    expect(() =>
      decryptJournalCiphertext({
        ...enc,
        key: key2,
        readerId: "r",
        devotionId: "d",
        entryId: "e",
      }),
    ).toThrow();
  });

  it("rejects AAD identity mismatch (cross-reader binding)", () => {
    const enc = encryptJournalPlaintext({
      plaintext: "secret",
      key,
      keyVersion: 1,
      readerId: "reader_a",
      devotionId: "d",
      entryId: "e",
    });
    expect(() =>
      decryptJournalCiphertext({
        ...enc,
        key,
        readerId: "reader_b",
        devotionId: "d",
        entryId: "e",
      }),
    ).toThrow();
  });
});
