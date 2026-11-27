#!/usr/bin/env node
/**
 * Reports whether .env.local shares the production Supabase project.
 *
 * Exit codes:
 *   0 — isolated, OR shared with explicit runtime opt-in (prints WARNING)
 *   1 — hard identity failures, or shared without opt-in
 *
 * Never prints credentials — only redacted host:port/db targets and project refs.
 *
 * Usage: node scripts/check-env-separation.mjs [localFile] [productionFile]
 */
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { formatDbTarget, loadEnvFile } from "./supabase-db-env.mjs";
import { SHARED_PRODUCTION_DB_ACK, evaluateEnvPolicy } from "./env-identity.mjs";

const localFile = process.argv[2] ?? ".env.local";
const productionFile = process.argv[3] ?? ".env.production";

const localPath = resolve(process.cwd(), localFile);
const productionPath = resolve(process.cwd(), productionFile);

if (!existsSync(localPath)) {
  console.error(`[check-env-separation] Missing ${localFile} — nothing to check.`);
  process.exit(1);
}

if (!existsSync(productionPath)) {
  console.log(
    `[check-env-separation] No ${productionFile} present; checking local identity only.`,
  );
}

const local = loadEnvFile(localPath, { readFileSync }, existsSync);
const production = existsSync(productionPath)
  ? loadEnvFile(productionPath, { readFileSync }, existsSync)
  : {};

const result = evaluateEnvPolicy("runtime", local, production);

console.log(`[check-env-separation] ${localFile} DATABASE_URL host:`, formatDbTarget(local.DATABASE_URL ?? ""));
if (existsSync(productionPath)) {
  console.log(
    `[check-env-separation] ${productionFile} DATABASE_URL host:`,
    formatDbTarget(production.DATABASE_URL ?? ""),
  );
}
console.log(`[check-env-separation] local project ref:`, result.localRef ?? "(unknown)");
console.log(
  `[check-env-separation] production project ref:`,
  result.productionRef ?? "(unknown)",
);
console.log(
  `[check-env-separation] shared production DB:`,
  result.sharesProductionDb ? "yes" : "no",
);
console.log(
  `[check-env-separation] shared opt-in:`,
  result.optIn ? "yes" : "no",
);

if (!result.ok) {
  console.error("[check-env-separation] FAILED:");
  for (const problem of result.problems) console.error(`  - ${problem}`);
  if (result.sharesProductionDb) {
    console.error("\n  To intentionally develop against the shared production database, set:");
    console.error("    ZOAM_ENV=development");
    console.error("    ZOAM_ALLOW_SHARED_PRODUCTION_DB=1");
    console.error(`    ZOAM_SHARED_DB_ACK=${SHARED_PRODUCTION_DB_ACK}`);
  }
  console.error("  See docs/environment-isolation.md");
  process.exit(1);
}

if (result.warnings.length > 0) {
  console.warn("[check-env-separation] WARNING — shared production database (opt-in accepted):");
  for (const warning of result.warnings) console.warn(`  ! ${warning}`);
  process.exit(0);
}

console.log("[check-env-separation] OK — local and production database identities differ.");
process.exit(0);
