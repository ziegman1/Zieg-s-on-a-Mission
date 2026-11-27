import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function generateReaderAuthToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashReaderAuthToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function tokensEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export function hashIpForStorage(ip: string | null | undefined): string | null {
  if (!ip) return null;
  return createHash("sha256").update(ip.trim(), "utf8").digest("hex").slice(0, 32);
}
