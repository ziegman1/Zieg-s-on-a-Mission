import "server-only";

/**
 * Trusted client IP for rate limiting on Vercel.
 * Prefer platform headers; never trust a spoofable leftmost XFF chain alone when
 * `x-vercel-forwarded-for` is present.
 */
export function getTrustedClientIp(req: Request): string | null {
  const vercel = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel) return vercel;

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  // On Vercel, the right-most (or platform-injected) value is more trustworthy than
  // a client-supplied leftmost hop. When only XFF exists (local/dev), take the first.
  const xff = req.headers.get("x-forwarded-for");
  if (!xff) return null;
  const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  if (process.env.VERCEL === "1" && parts.length > 1) {
    return parts[parts.length - 1] ?? null;
  }
  return parts[0] ?? null;
}
