#!/usr/bin/env node
/**
 * Generate a NEW ONE_STORY_READER_AUTH_SECRET for Vercel / .env.local.
 *
 * - Does not read, print, or retrieve any existing secrets.
 * - Does not write files; copy the printed value into Vercel manually.
 *
 * Usage:
 *   node scripts/generate-one-story-reader-auth-secret.mjs
 */
import { randomBytes } from "node:crypto";

const secret = randomBytes(48).toString("base64url");
process.stdout.write(`${secret}\n`);
process.stderr.write(
  "Generated ONE_STORY_READER_AUTH_SECRET (copy into Vercel Production; do not commit).\n",
);
