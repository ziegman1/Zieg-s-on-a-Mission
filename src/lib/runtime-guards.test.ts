import { afterEach, describe, expect, it } from "vitest";
import {
  getLiveCommerceBlockReason,
  getOutboundEmailBlockReason,
  getPrintifyMutationBlockReason,
  getZoamEnv,
} from "./runtime-guards";

const KEYS = [
  "ZOAM_ENV",
  "APP_ENV",
  "VERCEL_ENV",
  "EMAIL_DELIVERY_MODE",
  "EMAIL_ALLOW_REAL_RECIPIENTS",
  "ALLOW_LIVE_EXTERNAL_SERVICES",
  "STRIPE_SECRET_KEY",
  "PRINTIFY_API_KEY",
] as const;

afterEach(() => {
  for (const key of KEYS) delete process.env[key];
});

describe("runtime-guards", () => {
  it("blocks outbound email in development by default", () => {
    process.env.ZOAM_ENV = "development";
    expect(getZoamEnv()).toBe("development");
    expect(getOutboundEmailBlockReason()).toMatch(/blocked/i);
  });

  it("allows outbound email in production", () => {
    process.env.ZOAM_ENV = "production";
    expect(getOutboundEmailBlockReason()).toBeNull();
  });

  it("allows intentional development test sends only with dual flags", () => {
    process.env.ZOAM_ENV = "development";
    process.env.EMAIL_DELIVERY_MODE = "live";
    expect(getOutboundEmailBlockReason()).toMatch(/blocked/i);
    process.env.EMAIL_ALLOW_REAL_RECIPIENTS = "1";
    expect(getOutboundEmailBlockReason()).toBeNull();
  });

  it("blocks live Stripe keys in development", () => {
    process.env.ZOAM_ENV = "development";
    process.env.STRIPE_SECRET_KEY = "sk_live_example";
    expect(getLiveCommerceBlockReason()).toMatch(/Live Stripe/i);
  });

  it("allows Stripe test keys in development", () => {
    process.env.ZOAM_ENV = "development";
    process.env.STRIPE_SECRET_KEY = "sk_test_example";
    expect(getLiveCommerceBlockReason()).toBeNull();
  });

  it("blocks Printify mutations outside production by default", () => {
    process.env.ZOAM_ENV = "development";
    expect(getPrintifyMutationBlockReason()).toMatch(/Printify/i);
    process.env.ALLOW_LIVE_EXTERNAL_SERVICES = "1";
    expect(getPrintifyMutationBlockReason()).toBeNull();
  });
});
