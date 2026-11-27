#!/usr/bin/env node
/**
 * Gate for CLI email scripts (test:email, resend:emails).
 * Loads .env.local and refuses sends unless EMAIL_DELIVERY_MODE=live and
 * EMAIL_ALLOW_REAL_RECIPIENTS=1 (or ZOAM_ENV=production).
 */
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { loadEnvFile } from "./supabase-db-env.mjs";
import { resolveZoamEnv } from "./env-identity.mjs";

const env = {
  ...process.env,
  ...loadEnvFile(resolve(process.cwd(), ".env"), { readFileSync }, existsSync),
  ...loadEnvFile(resolve(process.cwd(), ".env.local"), { readFileSync }, existsSync),
};

const zoam = resolveZoamEnv(env);
const mode = (env.EMAIL_DELIVERY_MODE ?? "").trim().toLowerCase();
const allowRecipients = env.EMAIL_ALLOW_REAL_RECIPIENTS === "1";

if (zoam === "production") {
  console.log("[assert-outbound-email] OK (ZOAM_ENV=production).");
  process.exit(0);
}

if (mode === "live" && allowRecipients) {
  console.warn(
    "[assert-outbound-email] WARNING: intentional live email send from non-production environment.",
  );
  process.exit(0);
}

console.error("[assert-outbound-email] BLOCKED — refusing to send email from this environment.");
console.error(`  ZOAM_ENV=${zoam}`);
console.error(
  "  For intentional test sends set EMAIL_DELIVERY_MODE=live and EMAIL_ALLOW_REAL_RECIPIENTS=1.",
);
process.exit(1);
