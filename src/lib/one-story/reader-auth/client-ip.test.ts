import { afterEach, describe, expect, it } from "vitest";
import { getTrustedClientIp } from "./client-ip";

describe("trusted client IP", () => {
  afterEach(() => {
    delete process.env.VERCEL;
  });

  it("prefers x-vercel-forwarded-for", () => {
    const req = new Request("https://onestoryjourney.com/", {
      headers: {
        "x-forwarded-for": "1.1.1.1, 2.2.2.2",
        "x-vercel-forwarded-for": "9.9.9.9",
      },
    });
    expect(getTrustedClientIp(req)).toBe("9.9.9.9");
  });

  it("on Vercel without platform header, prefers the rightmost XFF hop", () => {
    process.env.VERCEL = "1";
    const req = new Request("https://onestoryjourney.com/", {
      headers: { "x-forwarded-for": "1.1.1.1, 8.8.8.8" },
    });
    expect(getTrustedClientIp(req)).toBe("8.8.8.8");
  });
});
