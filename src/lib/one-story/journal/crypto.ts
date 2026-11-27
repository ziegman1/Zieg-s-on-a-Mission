import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

export type JournalEncryptedPayload = {
  ciphertext: Buffer;
  nonce: Buffer;
  authTag: Buffer;
  keyVersion: number;
};

export function buildJournalAad(input: {
  readerId: string;
  devotionId: string;
  entryId: string;
  keyVersion: number;
}): Buffer {
  // Authenticated binding — tampering with any bound id fails decrypt.
  return Buffer.from(
    `one-story-journal|v${input.keyVersion}|${input.readerId}|${input.devotionId}|${input.entryId}`,
    "utf8",
  );
}

export function assertJournalKey(key: Buffer): void {
  if (key.length !== KEY_LENGTH) {
    throw new Error("Journal encryption key must be 32 bytes.");
  }
}

/**
 * AES-256-GCM encrypt. Fresh random 12-byte nonce every call — never reuse with the same key.
 */
export function encryptJournalPlaintext(input: {
  plaintext: string;
  key: Buffer;
  keyVersion: number;
  readerId: string;
  devotionId: string;
  entryId: string;
  /** Test-only nonce injection — production callers must omit. */
  nonceForTests?: Buffer;
}): JournalEncryptedPayload {
  assertJournalKey(input.key);
  const nonce = input.nonceForTests ?? randomBytes(IV_LENGTH);
  if (nonce.length !== IV_LENGTH) {
    throw new Error("Journal nonce must be 12 bytes.");
  }
  const aad = buildJournalAad(input);
  const cipher = createCipheriv(ALGO, input.key, nonce);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([
    cipher.update(input.plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  if (authTag.length !== TAG_LENGTH) {
    throw new Error("Unexpected GCM tag length.");
  }
  return {
    ciphertext,
    nonce,
    authTag,
    keyVersion: input.keyVersion,
  };
}

export function decryptJournalCiphertext(input: {
  ciphertext: Buffer;
  nonce: Buffer;
  authTag: Buffer;
  key: Buffer;
  keyVersion: number;
  readerId: string;
  devotionId: string;
  entryId: string;
}): string {
  assertJournalKey(input.key);
  if (input.nonce.length !== IV_LENGTH) {
    throw new Error("Invalid journal nonce.");
  }
  if (input.authTag.length !== TAG_LENGTH) {
    throw new Error("Invalid journal auth tag.");
  }
  const aad = buildJournalAad(input);
  const decipher = createDecipheriv(ALGO, input.key, input.nonce);
  decipher.setAAD(aad);
  decipher.setAuthTag(input.authTag);
  const plaintext = Buffer.concat([
    decipher.update(input.ciphertext),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}

/** Constant-time buffer compare helper for tests. */
export function buffersEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
