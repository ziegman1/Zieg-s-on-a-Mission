import { vi } from "vitest";

vi.mock("server-only", () => ({}));

/**
 * Developer shells often inherit VERCEL=1 / VERCEL_ENV=production from the
 * Vercel CLI. Clear them so unit tests see a non-production runtime unless a
 * test explicitly stubs them (e.g. production mock rejection, analytics geo).
 */
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;
