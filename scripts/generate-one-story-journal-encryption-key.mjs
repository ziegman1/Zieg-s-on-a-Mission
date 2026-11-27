#!/usr/bin/env node
/**
 * Generate a NEW ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1 (32 bytes, base64url).
 *
 * - Does not read, print, or retrieve any existing secrets.
 * - Does not write files; copy into Vercel manually when approved.
 *
 * Usage:
 *   node scripts/generate-one-story-journal-encryption-key.mjs
 */
import { randomBytes } from "node:crypto";

const key = randomBytes(32).toString("base64url");
process.stdout.write(`${key}\n`);
process.stderr.write(
  "Generated ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1 (32-byte AES key; copy into Vercel; do not commit).\n",
);
