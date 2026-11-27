import { describe, expect, it } from "vitest";
import {
  generateReaderAuthToken,
  hashIpForStorage,
  hashReaderAuthToken,
  tokensEqualHex,
} from "./tokens";

describe("ONE STORY reader auth tokens", () => {
  it("generates high-entropy single-use raw tokens", () => {
    const a = generateReaderAuthToken();
    const b = generateReaderAuthToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });

  it("stores only hashes, never reversible tokens", () => {
    const raw = generateReaderAuthToken();
    const hash = hashReaderAuthToken(raw);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(raw);
    expect(hashReaderAuthToken(raw)).toBe(hash);
  });

  it("compares hex digests in constant time", () => {
    const h = hashReaderAuthToken("sample-token");
    expect(tokensEqualHex(h, h)).toBe(true);
    expect(tokensEqualHex(h, "0".repeat(64))).toBe(false);
    expect(tokensEqualHex("ab", "abcd")).toBe(false);
  });

  it("hashes IPs for storage without retaining raw addresses", () => {
    expect(hashIpForStorage(null)).toBeNull();
    const hashed = hashIpForStorage("203.0.113.10");
    expect(hashed).toMatch(/^[a-f0-9]{32}$/);
    expect(hashed).not.toContain("203");
  });
});
