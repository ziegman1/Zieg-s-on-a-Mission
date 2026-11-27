#!/usr/bin/env node
/**
 * Gate for local development commands.
 *
 * Modes:
 *   --mode=runtime   (default)  Allows shared production DB with explicit opt-in.
 *   --mode=mutating             Always blocks shared production DB (migrate/push/seed).
 *
 * Never prints secrets — only project refs / host summaries.
 */
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { formatDbTarget, loadEnvFile } from "./supabase-db-env.mjs";
import {
  SHARED_PRODUCTION_DB_ACK,
  evaluateEnvPolicy,
  resolveDatabaseProjectRef,
  resolveZoamEnv,
} from "./env-identity.mjs";

const modeArg = process.argv.find((a) => a.startsWith("--mode="));
const mode = modeArg?.slice("--mode=".length) === "mutating" ? "mutating" : "runtime";

const localPath = resolve(process.cwd(), ".env.local");
const productionPath = resolve(process.cwd(), ".env.production");

if (!existsSync(localPath)) {
  console.error("[assert-dev-environment] Missing .env.local.");
  console.error("  See docs/environment-isolation.md for setup.");
  process.exit(1);
}

const localEnv = {
  ...loadEnvFile(localPath, { readFileSync }, existsSync),
  // Process env wins for CI / one-off overrides
  ...Object.fromEntries(
    [
      "ZOAM_ENV",
      "ZOAM_ALLOW_SHARED_PRODUCTION_DB",
      "ZOAM_SHARED_DB_ACK",
      "PRODUCTION_SUPABASE_PROJECT_REF",
    ]
      .filter((k) => process.env[k])
      .map((k) => [k, process.env[k]]),
  ),
};
const productionEnv = existsSync(productionPath)
  ? loadEnvFile(productionPath, { readFileSync }, existsSync)
  : {};

const result = evaluateEnvPolicy(mode, localEnv, productionEnv);

console.log("[assert-dev-environment] mode:", mode);
console.log("[assert-dev-environment] ZOAM_ENV:", resolveZoamEnv(localEnv));
console.log(
  "[assert-dev-environment] local project ref:",
  resolveDatabaseProjectRef(localEnv) ?? "(unknown)",
);
console.log(
  "[assert-dev-environment] DATABASE_URL host:",
  formatDbTarget(localEnv.DATABASE_URL ?? ""),
);

if (!result.ok) {
  console.error(
    `[assert-dev-environment] BLOCKED (${mode}) — refusing to run against an unsafe environment:`,
  );
  for (const problem of result.problems) console.error(`  - ${problem}`);
  if (mode === "runtime" && result.sharesProductionDb) {
    console.error("\n  Owner-approved shared DB local development requires BOTH in .env.local:");
    console.error("    ZOAM_ALLOW_SHARED_PRODUCTION_DB=1");
    console.error(`    ZOAM_SHARED_DB_ACK=${SHARED_PRODUCTION_DB_ACK}`);
    console.error("  Plus ZOAM_ENV=development.");
  }
  if (mode === "mutating") {
    console.error(
      "\n  Schema/data mutation commands stay blocked on the shared production database.",
    );
    console.error(
      "  Intentional production migrate: CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND npm run db:migrate:deploy:production",
    );
  }
  console.error("  Guide: docs/environment-isolation.md");
  process.exit(1);
}

if (result.warnings.length > 0) {
  console.warn("============================================================");
  console.warn("[assert-dev-environment] WARNING — SHARED PRODUCTION DATABASE");
  for (const warning of result.warnings) {
    console.warn(`  ! ${warning}`);
  }
  console.warn("============================================================");
} else {
  console.log(
    "[assert-dev-environment] OK — development environment is isolated from production.",
  );
}
