#!/usr/bin/env node
/**
 * Local-safe `prisma migrate deploy`.
 *
 * Prisma uses schema `directUrl` (DIRECT_URL) for migrations. When db.<ref>.supabase.co:5432
 * is blocked on your network, this script probes DIRECT_URL then falls back to the Supabase
 * session pooler on :5432 (derived from DATABASE_URL).
 *
 * Production path (intentional only):
 *   CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND ALLOW_PRODUCTION_MIGRATE=1 \
 *     MIGRATE_ENV_FILE=.env.production npm run db:migrate:deploy:production
 *
 * Does not modify .env files.
 */
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { spawnSync } from "child_process";
import { loadPrismaEnv, assertSupabasePrismaEnv } from "./load-prisma-env.mjs";
import { formatDbTarget, loadEnvFile } from "./supabase-db-env.mjs";
import { resolveMigrateDirectUrl } from "./resolve-migrate-url.mjs";
import {
  isProductionDatabaseTarget,
  resolveDatabaseProjectRef,
  resolveZoamEnv,
} from "./env-identity.mjs";

const envFiles = process.env.MIGRATE_ENV_FILE
  ? [process.env.MIGRATE_ENV_FILE]
  : [".env", ".env.local"];

const usingProductionFile = envFiles.some((f) => f.includes(".env.production"));
const label = usingProductionFile ? "migrate-deploy:production" : "migrate-deploy";

const baseEnv = loadPrismaEnv(envFiles);
assertSupabasePrismaEnv(baseEnv, { label });

const productionPath = resolve(process.cwd(), ".env.production");
const productionFileEnv = existsSync(productionPath)
  ? loadEnvFile(productionPath, { readFileSync }, existsSync)
  : {};
const productionRef =
  (process.env.PRODUCTION_SUPABASE_PROJECT_REF ||
    productionFileEnv.PRODUCTION_SUPABASE_PROJECT_REF ||
    resolveDatabaseProjectRef(productionFileEnv) ||
    "")
    .trim()
    .toLowerCase() || null;

const targetRef = resolveDatabaseProjectRef(baseEnv);
const targetingProduction =
  usingProductionFile || isProductionDatabaseTarget(baseEnv, productionRef);

console.log(`[${label}] ZOAM_ENV:`, resolveZoamEnv(baseEnv));
console.log(`[${label}] target project ref:`, targetRef ?? "(unknown)");
console.log(`[${label}] DATABASE_URL (app runtime):`, formatDbTarget(baseEnv.DATABASE_URL));
console.log(`[${label}] DIRECT_URL (configured):`, formatDbTarget(baseEnv.DIRECT_URL));

if (targetingProduction) {
  const allow = process.env.ALLOW_PRODUCTION_MIGRATE === "1";
  const confirm = process.env.CONFIRM_PRODUCTION_MIGRATE === "I_UNDERSTAND";
  if (!allow || !confirm) {
    console.error(`[${label}] BLOCKED — production database migration requires BOTH:`);
    console.error("  ALLOW_PRODUCTION_MIGRATE=1");
    console.error('  CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND');
    console.error(
      "  Example: CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND npm run db:migrate:deploy:production",
    );
    process.exit(1);
  }
  console.warn(`[${label}] Production migration authorization accepted.`);
} else {
  // Non-production migrate deploy still must not silently hit prod via misconfigured .env.local
  if (productionRef && targetRef && targetRef === productionRef) {
    console.error(`[${label}] BLOCKED — migrate target matches production project ref (${productionRef}).`);
    console.error("  Use an isolated development database, or the authorized production migrate path.");
    process.exit(1);
  }
}

const { migrateDirectUrl, source } = await resolveMigrateDirectUrl(baseEnv);
console.log(`[${label}] Using for migrate:`, source);
console.log(`[${label}] Migrate target:`, formatDbTarget(migrateDirectUrl));

const migrateEnv = {
  ...process.env,
  ...baseEnv,
  DIRECT_URL: migrateDirectUrl,
};

const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  env: migrateEnv,
});

process.exit(result.status ?? 1);
