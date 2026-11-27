import "server-only";

import { prisma } from "@/lib/db";

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number; reason: "limited" | "unavailable" };

type MemoryBucket = { count: number; windowEndsAt: number };

/** Test-only in-memory store — never used when NODE_ENV is production. */
const memoryBuckets = new Map<string, MemoryBucket>();

export function resetReaderAuthRateLimitsForTests(): void {
  memoryBuckets.clear();
}

function useMemoryRateLimit(): boolean {
  // Production / Vercel production / ZOAM_ENV=production never use in-memory buckets.
  if (process.env.NODE_ENV === "production") return false;
  const vercel = (process.env.VERCEL_ENV ?? "").trim().toLowerCase();
  if (vercel === "production") return false;
  const zoam = (process.env.ZOAM_ENV ?? process.env.APP_ENV ?? "").trim().toLowerCase();
  if (zoam === "production" || zoam === "prod") return false;
  const mode = (process.env.ONE_STORY_READER_AUTH_RATE_LIMIT_MODE ?? "").trim().toLowerCase();
  return mode === "memory" || process.env.NODE_ENV === "test";
}

function checkMemory(input: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs: number;
}): RateLimitResult {
  const existing = memoryBuckets.get(input.key);
  if (!existing || existing.windowEndsAt <= input.nowMs) {
    memoryBuckets.set(input.key, {
      count: 1,
      windowEndsAt: input.nowMs + input.windowMs,
    });
    return { ok: true };
  }
  if (existing.count >= input.limit) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.windowEndsAt - input.nowMs) / 1000)),
      reason: "limited",
    };
  }
  existing.count += 1;
  return { ok: true };
}

/**
 * Durable Postgres rate limit (atomic upsert). Fail closed if the database is unavailable.
 */
export async function checkReaderAuthRateLimit(input: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): Promise<RateLimitResult> {
  const nowMs = input.nowMs ?? Date.now();

  if (useMemoryRateLimit()) {
    return checkMemory({ ...input, nowMs });
  }

  const windowEndsAt = new Date(nowMs + input.windowMs);

  try {
    const rows = await prisma.$queryRaw<
      Array<{ count: number; window_ends_at: Date }>
    >`
      INSERT INTO "one_story_reader_auth_rate_buckets"
        ("bucket_key", "count", "window_ends_at", "updated_at")
      VALUES
        (${input.key}, 1, ${windowEndsAt}, NOW())
      ON CONFLICT ("bucket_key") DO UPDATE SET
        "count" = CASE
          WHEN "one_story_reader_auth_rate_buckets"."window_ends_at" <= NOW() THEN 1
          ELSE "one_story_reader_auth_rate_buckets"."count" + 1
        END,
        "window_ends_at" = CASE
          WHEN "one_story_reader_auth_rate_buckets"."window_ends_at" <= NOW()
            THEN EXCLUDED."window_ends_at"
          ELSE "one_story_reader_auth_rate_buckets"."window_ends_at"
        END,
        "updated_at" = NOW()
      RETURNING "count", "window_ends_at"
    `;

    const row = rows[0];
    if (!row) {
      return { ok: false, retryAfterSec: 60, reason: "unavailable" };
    }
    if (row.count > input.limit) {
      const ends = new Date(row.window_ends_at).getTime();
      return {
        ok: false,
        retryAfterSec: Math.max(1, Math.ceil((ends - nowMs) / 1000)),
        reason: "limited",
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, retryAfterSec: 60, reason: "unavailable" };
  }
}

/** Best-effort cleanup of expired rate buckets. */
export async function cleanupExpiredReaderAuthRateBuckets(
  nowMs = Date.now(),
): Promise<number> {
  if (useMemoryRateLimit()) {
    let removed = 0;
    for (const [key, bucket] of memoryBuckets) {
      if (bucket.windowEndsAt <= nowMs) {
        memoryBuckets.delete(key);
        removed += 1;
      }
    }
    return removed;
  }
  try {
    const result = await prisma.oneStoryReaderAuthRateBucket.deleteMany({
      where: { windowEndsAt: { lt: new Date(nowMs) } },
    });
    return result.count;
  } catch {
    return 0;
  }
}
