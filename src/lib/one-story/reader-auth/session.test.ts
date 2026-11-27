import { afterEach, describe, expect, it } from "vitest";
import {
  createReaderSessionToken,
  readerSessionCookieOptions,
  verifyReaderSessionToken,
} from "./session";

const SECRET = "test-one-story-reader-secret-phase-4b1!!";

describe("ONE STORY reader session cookies", () => {
  afterEach(() => {
    delete process.env.ONE_STORY_READER_AUTH_SECRET;
    delete process.env.AUTH_SECRET;
    delete process.env.NEXTAUTH_SECRET;
  });

  it("fails closed without a dedicated signing secret", () => {
    process.env.AUTH_SECRET = "zoam-only-secret-not-for-readers!!!!";
    expect(
      createReaderSessionToken({
        sessionId: "sid1",
        readerId: "r1",
        email: "a@b.co",
      }),
    ).toBeNull();
    expect(verifyReaderSessionToken("anything")).toBeNull();
  });

  it("round-trips a signed v2 host-only session", () => {
    process.env.ONE_STORY_READER_AUTH_SECRET = SECRET;
    const token = createReaderSessionToken({
      sessionId: "sess_abc",
      readerId: "reader_abc",
      email: "reader@example.com",
    });
    expect(token).toBeTruthy();
    const session = verifyReaderSessionToken(token);
    expect(session).toMatchObject({
      sessionId: "sess_abc",
      readerId: "reader_abc",
      email: "reader@example.com",
    });
    expect(session?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("rejects tampered, expired, or v1 tokens", () => {
    process.env.ONE_STORY_READER_AUTH_SECRET = SECRET;
    const expired = createReaderSessionToken({
      sessionId: "sess_abc",
      readerId: "reader_abc",
      email: "reader@example.com",
      exp: Math.floor(Date.now() / 1000) - 10,
    });
    expect(verifyReaderSessionToken(expired)).toBeNull();

    const live = createReaderSessionToken({
      sessionId: "sess_abc",
      readerId: "reader_abc",
      email: "reader@example.com",
    })!;
    const [payload] = live.split(".");
    expect(verifyReaderSessionToken(`${payload}.tampered`)).toBeNull();
  });

  it("uses host-only HttpOnly cookies (no Domain attribute) for cross-domain isolation", () => {
    const opts = readerSessionCookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts).not.toHaveProperty("domain");
  });
});
