/**
 * Runtime guards for outbound email and live external services.
 * Prefer ZOAM_ENV + key-shape checks over filenames.
 */

export type ZoamEnv = "development" | "preview" | "production" | "unknown";

export function getZoamEnv(): ZoamEnv {
  const raw = (process.env.ZOAM_ENV ?? process.env.APP_ENV ?? "").trim().toLowerCase();
  if (raw === "development" || raw === "dev" || raw === "local") return "development";
  if (raw === "preview" || raw === "staging") return "preview";
  if (raw === "production" || raw === "prod") return "production";
  // Vercel fallback when ZOAM_ENV not set on a deployment
  const vercel = (process.env.VERCEL_ENV ?? "").trim().toLowerCase();
  if (vercel === "production") return "production";
  if (vercel === "preview") return "preview";
  if (vercel === "development") return "development";
  return "unknown";
}

export function getOutboundEmailBlockReason(): string | null {
  const mode = (process.env.EMAIL_DELIVERY_MODE ?? "").trim().toLowerCase();
  const env = getZoamEnv();

  if (env === "production") return null;

  if (mode === "live") {
    if (env === "preview") return null;
    if (
      env === "development" &&
      process.env.EMAIL_ALLOW_REAL_RECIPIENTS === "1"
    ) {
      return null;
    }
  }

  if (env === "development" || env === "unknown") {
    return (
      "Outbound email blocked in non-production. Set ZOAM_ENV=development and leave EMAIL_DELIVERY_MODE unset, " +
      "or explicitly set EMAIL_DELIVERY_MODE=live and EMAIL_ALLOW_REAL_RECIPIENTS=1 for intentional test sends."
    );
  }

  if (env === "preview" && mode !== "live") {
    return "Outbound email blocked on preview unless EMAIL_DELIVERY_MODE=live.";
  }

  return "Outbound email blocked by runtime environment policy.";
}

export function isOutboundEmailAllowed(): boolean {
  return getOutboundEmailBlockReason() === null;
}

export function getLiveCommerceBlockReason(stripeSecretKey?: string): string | null {
  const env = getZoamEnv();
  const key = (stripeSecretKey ?? process.env.STRIPE_SECRET_KEY ?? "").trim();
  const allow = process.env.ALLOW_LIVE_EXTERNAL_SERVICES === "1";
  const isLiveStripe = key.startsWith("sk_live_");
  const printifyConfigured = Boolean(
    (process.env.PRINTIFY_API_KEY ?? process.env.PRINTIFY_API_TOKEN ?? "").trim(),
  );

  if (env === "production") return null;

  if (env === "development" || env === "unknown") {
    if (isLiveStripe && !allow) {
      return (
        "Live Stripe keys (sk_live_) are blocked in development. Use sk_test_ keys, or set " +
        "ALLOW_LIVE_EXTERNAL_SERVICES=1 only for intentional live testing."
      );
    }
    if (!isLiveStripe && key.startsWith("sk_test_")) return null;
    if (!key) return null;
    if (printifyConfigured && !allow && !key.startsWith("sk_test_")) {
      // Printify has no test mode equivalent in-app; require explicit allow for fulfillment-side ops.
      return null;
    }
  }

  if (env === "preview" && isLiveStripe && !allow) {
    return "Live Stripe keys are blocked on preview unless ALLOW_LIVE_EXTERNAL_SERVICES=1.";
  }

  return null;
}

export function isLiveCommerceAllowed(stripeSecretKey?: string): boolean {
  return getLiveCommerceBlockReason(stripeSecretKey) === null;
}

export function getPrintifyMutationBlockReason(): string | null {
  const env = getZoamEnv();
  if (env === "production") return null;
  if (process.env.ALLOW_LIVE_EXTERNAL_SERVICES === "1") return null;
  if (env === "development" || env === "unknown" || env === "preview") {
    return (
      "Printify catalog sync / fulfillment mutations are blocked outside production unless " +
      "ALLOW_LIVE_EXTERNAL_SERVICES=1."
    );
  }
  return null;
}
