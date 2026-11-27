import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  getOneStoryReaderAuthSecret,
  ONE_STORY_READER_COOKIE,
  ONE_STORY_READER_SESSION_MAX_AGE_SECONDS,
} from "@/lib/one-story/reader-auth/config";
import { hashIpForStorage } from "@/lib/one-story/reader-auth/tokens";

/** Fresh-auth window granted on magic-link sign-in (sensitive ops). */
const FRESH_AUTH_MS = 1000 * 60 * 15;

export type OneStoryReaderSession = {
  sessionId: string;
  readerId: string;
  email: string;
  exp: number;
};

function b64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromB64url(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, "base64");
}

function sign(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function createReaderSessionToken(
  session: Omit<OneStoryReaderSession, "exp"> & { exp?: number },
  nowMs = Date.now(),
): string | null {
  const secret = getOneStoryReaderAuthSecret();
  if (!secret) return null;
  const exp =
    session.exp ??
    Math.floor(nowMs / 1000) + ONE_STORY_READER_SESSION_MAX_AGE_SECONDS;
  const payload = b64url(
    JSON.stringify({
      v: 2,
      sid: session.sessionId,
      sub: session.readerId,
      email: session.email,
      exp,
    }),
  );
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyReaderSessionToken(
  token: string | null | undefined,
  nowMs = Date.now(),
): OneStoryReaderSession | null {
  if (!token) return null;
  const secret = getOneStoryReaderAuthSecret();
  if (!secret) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload, secret);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const raw = JSON.parse(fromB64url(payload).toString("utf8")) as {
      v?: number;
      sid?: string;
      sub?: string;
      email?: string;
      exp?: number;
    };
    // v1 tokens (pre-revocation) are rejected — force re-auth after 4B.1.
    if (
      raw.v !== 2 ||
      !raw.sid ||
      !raw.sub ||
      !raw.email ||
      typeof raw.exp !== "number"
    ) {
      return null;
    }
    if (raw.exp * 1000 <= nowMs) return null;
    return {
      sessionId: raw.sid,
      readerId: raw.sub,
      email: raw.email,
      exp: raw.exp,
    };
  } catch {
    return null;
  }
}

export function readerSessionCookieOptions(maxAge = ONE_STORY_READER_SESSION_MAX_AGE_SECONDS) {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    path: "/",
    secure,
    maxAge,
    // Host-only: omit Domain so the cookie never crosses ZOAM ↔ ONE STORY hosts.
  };
}

/**
 * Create a server-side session row + host-only cookie.
 * New session id on every successful magic-link confirm (session fixation prevention).
 */
export function coarseUserAgentHint(ua: string | null | undefined): string | null {
  if (!ua) return null;
  const s = ua.slice(0, 180);
  if (/iPhone|iPad/i.test(s)) return "Apple device";
  if (/Android/i.test(s)) return "Android device";
  if (/Macintosh/i.test(s)) return "Mac browser";
  if (/Windows/i.test(s)) return "Windows browser";
  if (/Linux/i.test(s)) return "Linux browser";
  return "Web browser";
}

export async function createAndSetOneStoryReaderSession(input: {
  readerId: string;
  email: string;
  requestIp?: string | null;
  userAgent?: string | null;
  nowMs?: number;
}): Promise<boolean> {
  const secret = getOneStoryReaderAuthSecret();
  if (!secret) return false;
  const nowMs = input.nowMs ?? Date.now();
  const expiresAt = new Date(nowMs + ONE_STORY_READER_SESSION_MAX_AGE_SECONDS * 1000);
  const freshUntil = new Date(nowMs + FRESH_AUTH_MS);

  const row = await prisma.oneStoryReaderSession.create({
    data: {
      readerId: input.readerId,
      expiresAt,
      lastSeenAt: new Date(nowMs),
      freshUntil,
      createdIpHash: hashIpForStorage(input.requestIp),
      userAgentHint: coarseUserAgentHint(input.userAgent),
    },
  });

  const token = createReaderSessionToken({
    sessionId: row.id,
    readerId: input.readerId,
    email: input.email,
    exp: Math.floor(expiresAt.getTime() / 1000),
  });
  if (!token) return false;

  const jar = await cookies();
  jar.set(ONE_STORY_READER_COOKIE, token, readerSessionCookieOptions());
  return true;
}

export async function readOneStoryReaderSession(): Promise<OneStoryReaderSession | null> {
  const jar = await cookies();
  const parsed = verifyReaderSessionToken(jar.get(ONE_STORY_READER_COOKIE)?.value);
  if (!parsed) return null;

  const row = await prisma.oneStoryReaderSession.findUnique({
    where: { id: parsed.sessionId },
    select: {
      id: true,
      readerId: true,
      expiresAt: true,
      revokedAt: true,
    },
  });
  if (!row) return null;
  if (row.revokedAt) return null;
  if (row.expiresAt.getTime() <= Date.now()) return null;
  if (row.readerId !== parsed.readerId) return null;

  return parsed;
}

/** @deprecated Prefer createAndSetOneStoryReaderSession — kept for narrow unit tests of cookie signing. */
export async function setOneStoryReaderSessionCookie(
  session: Omit<OneStoryReaderSession, "exp" | "sessionId"> & { sessionId?: string },
): Promise<boolean> {
  if (!session.sessionId) return false;
  const token = createReaderSessionToken({
    sessionId: session.sessionId,
    readerId: session.readerId,
    email: session.email,
  });
  if (!token) return false;
  const jar = await cookies();
  jar.set(ONE_STORY_READER_COOKIE, token, readerSessionCookieOptions());
  return true;
}

export async function revokeOneStoryReaderSession(
  sessionId: string | null | undefined,
): Promise<void> {
  if (!sessionId) return;
  try {
    await prisma.oneStoryReaderSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } catch {
    /* fail soft on revoke write — cookie clear still proceeds */
  }
}

export async function clearOneStoryReaderSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.set(ONE_STORY_READER_COOKIE, "", {
    ...readerSessionCookieOptions(0),
    maxAge: 0,
  });
}

export async function signOutOneStoryReaderSession(): Promise<void> {
  const jar = await cookies();
  const parsed = verifyReaderSessionToken(jar.get(ONE_STORY_READER_COOKIE)?.value);
  if (parsed?.sessionId) {
    await revokeOneStoryReaderSession(parsed.sessionId);
  }
  await clearOneStoryReaderSessionCookie();
}
