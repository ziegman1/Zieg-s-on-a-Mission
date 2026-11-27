import { randomBytes } from "node:crypto";

/** Stable unique id for journal entries (not derived from titles/slugs). */
export function createId(): string {
  return `jrn_${randomBytes(16).toString("base64url")}`;
}
