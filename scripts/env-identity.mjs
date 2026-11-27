/**
 * Environment / database identity helpers (no secrets printed).
 * Used by separation checks, migrate guards, and assert-dev-environment.
 */

import { cleanDbUrl, parseDbTarget } from "./supabase-db-env.mjs";

const POOLER_USER_REF_RE = /^postgres\.([a-z0-9]+)$/i;
const DIRECT_HOST_REF_RE = /^db\.([a-z0-9]+)\.supabase\.co$/i;
const SUPABASE_URL_REF_RE = /^https?:\/\/([a-z0-9]+)\.supabase\.co\/?$/i;

export const SHARED_PRODUCTION_DB_ACK = "I_UNDERSTAND_SHARED_PRODUCTION_DB";

/**
 * Extract Supabase project ref from a Postgres URL or NEXT_PUBLIC_SUPABASE_URL.
 * @param {string | undefined} url
 * @returns {string | null}
 */
export function extractSupabaseProjectRef(url) {
  const cleaned = cleanDbUrl(url ?? "");
  if (!cleaned) return null;

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const u = new URL(cleaned);
      const m = SUPABASE_URL_REF_RE.exec(`${u.protocol}//${u.hostname}/`);
      return m ? m[1].toLowerCase() : null;
    } catch {
      return null;
    }
  }

  const target = parseDbTarget(cleaned);
  if (!target) return null;

  const direct = DIRECT_HOST_REF_RE.exec(target.hostname);
  if (direct) return direct[1].toLowerCase();

  try {
    const httpish = cleaned.replace(/^postgresql:\/\//, "http://");
    const u = new URL(httpish);
    const user = decodeURIComponent(u.username || "");
    const poolerUser = POOLER_USER_REF_RE.exec(user);
    if (poolerUser) return poolerUser[1].toLowerCase();
  } catch {
    /* ignore */
  }

  return null;
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {string | null}
 */
export function resolveDatabaseProjectRef(env) {
  return (
    extractSupabaseProjectRef(env.DIRECT_URL) ||
    extractSupabaseProjectRef(env.DATABASE_URL) ||
    extractSupabaseProjectRef(env.NEXT_PUBLIC_SUPABASE_URL) ||
    extractSupabaseProjectRef(env.SUPABASE_URL) ||
    null
  );
}

/**
 * @param {string | undefined} value
 * @returns {"development" | "preview" | "production" | "unknown"}
 */
export function normalizeZoamEnv(value) {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "development" || v === "dev" || v === "local") return "development";
  if (v === "preview" || v === "staging") return "preview";
  if (v === "production" || v === "prod") return "production";
  return "unknown";
}

/**
 * @param {Record<string, string | undefined>} env
 */
export function resolveZoamEnv(env) {
  return normalizeZoamEnv(env.ZOAM_ENV ?? env.APP_ENV);
}

/**
 * Explicit owner opt-in to run local runtime against the shared production Supabase project.
 * Does NOT authorize migrations, resets, seeds, or schema changes.
 * @param {Record<string, string | undefined>} env
 */
export function hasSharedProductionDbOptIn(env) {
  return (
    env.ZOAM_ALLOW_SHARED_PRODUCTION_DB === "1" &&
    (env.ZOAM_SHARED_DB_ACK ?? "").trim() === SHARED_PRODUCTION_DB_ACK
  );
}

/**
 * @param {Record<string, string | undefined>} localEnv
 * @param {Record<string, string | undefined>} productionEnv
 * @returns {{
 *   hardProblems: string[],
 *   sharedProblems: string[],
 *   localRef: string | null,
 *   productionRef: string | null,
 *   sharesProductionDb: boolean,
 * }}
 */
export function classifyEnvProblems(localEnv, productionEnv) {
  const hardProblems = [];
  const sharedProblems = [];
  const localRef = resolveDatabaseProjectRef(localEnv);
  const productionRef =
    (productionEnv.PRODUCTION_SUPABASE_PROJECT_REF ||
      localEnv.PRODUCTION_SUPABASE_PROJECT_REF ||
      "")
      .trim()
      .toLowerCase() || resolveDatabaseProjectRef(productionEnv);

  const localZoam = resolveZoamEnv(localEnv);
  if (localZoam === "unknown") {
    hardProblems.push(
      ".env.local must set ZOAM_ENV=development (explicit environment identification).",
    );
  } else if (localZoam === "production") {
    hardProblems.push(".env.local must not set ZOAM_ENV=production.");
  } else if (localZoam !== "development") {
    hardProblems.push(
      `.env.local ZOAM_ENV must be development for local work (got ${localZoam}).`,
    );
  }

  if (!localRef) {
    hardProblems.push(
      "Could not determine Supabase project ref from .env.local database URLs.",
    );
  }

  const supabaseUrlRef = extractSupabaseProjectRef(
    localEnv.NEXT_PUBLIC_SUPABASE_URL ?? localEnv.SUPABASE_URL,
  );
  if (localRef && supabaseUrlRef && localRef !== supabaseUrlRef) {
    hardProblems.push(
      `NEXT_PUBLIC_SUPABASE_URL project (${supabaseUrlRef}) does not match database project (${localRef}).`,
    );
  }

  if (localEnv.VERCEL_ENV === "production" || localEnv.VERCEL_TARGET_ENV === "production") {
    sharedProblems.push(
      ".env.local carries production Vercel markers (VERCEL_ENV / VERCEL_TARGET_ENV).",
    );
  }

  let sharesProductionDb = false;

  if (productionRef && localRef && localRef === productionRef) {
    sharesProductionDb = true;
    sharedProblems.push(
      `Local database project ref (${localRef}) matches production.`,
    );
  }

  const localDb = cleanDbUrl(localEnv.DATABASE_URL ?? "");
  const prodDb = cleanDbUrl(productionEnv.DATABASE_URL ?? "");
  if (localDb && prodDb && localDb === prodDb) {
    sharesProductionDb = true;
    sharedProblems.push(".env.local DATABASE_URL is identical to .env.production.");
  }

  const localDirect = cleanDbUrl(localEnv.DIRECT_URL ?? "");
  const prodDirect = cleanDbUrl(productionEnv.DIRECT_URL ?? "");
  if (localDirect && prodDirect && localDirect === prodDirect) {
    sharesProductionDb = true;
    sharedProblems.push(".env.local DIRECT_URL is identical to .env.production.");
  }

  const declaredProd =
    (localEnv.PRODUCTION_SUPABASE_PROJECT_REF ||
      productionEnv.PRODUCTION_SUPABASE_PROJECT_REF ||
      "")
      .trim()
      .toLowerCase();
  if (declaredProd && localRef && localRef === declaredProd) {
    sharesProductionDb = true;
    sharedProblems.push(
      `Local project ref (${localRef}) equals PRODUCTION_SUPABASE_PROJECT_REF.`,
    );
  }

  return {
    hardProblems,
    sharedProblems,
    localRef,
    productionRef,
    sharesProductionDb,
  };
}

/**
 * @param {"runtime" | "mutating"} mode
 * @param {Record<string, string | undefined>} localEnv
 * @param {Record<string, string | undefined>} productionEnv
 */
export function evaluateEnvPolicy(mode, localEnv, productionEnv) {
  const classified = classifyEnvProblems(localEnv, productionEnv);
  const optIn = hasSharedProductionDbOptIn(localEnv);
  const problems = [...classified.hardProblems];

  if (classified.sharesProductionDb || classified.sharedProblems.length > 0) {
    if (mode === "mutating") {
      problems.push(
        ...classified.sharedProblems,
        "Mutating database commands are blocked against the shared production project. Use CONFIRM_PRODUCTION_MIGRATE=I_UNDERSTAND npm run db:migrate:deploy:production only for intentional schema deploys.",
      );
    } else if (!optIn) {
      problems.push(
        ...classified.sharedProblems,
        `Shared production database requires explicit opt-in: ZOAM_ALLOW_SHARED_PRODUCTION_DB=1 and ZOAM_SHARED_DB_ACK=${SHARED_PRODUCTION_DB_ACK}.`,
      );
    }
  }

  return {
    ok: problems.length === 0,
    problems,
    warnings:
      mode === "runtime" && optIn && classified.sharesProductionDb
        ? [
            "LOCAL DEVELOPMENT IS CONNECTED TO THE PRODUCTION SUPABASE DATABASE.",
            "Migrations, resets, seeds, and schema pushes remain blocked.",
            "Outbound email, live Stripe, and Printify mutations remain blocked.",
            "Treat all writes (admin UI, imports) as production data changes.",
          ]
        : [],
    optIn,
    ...classified,
  };
}

/**
 * Backward-compatible helper used by older call sites / tests.
 * @param {Record<string, string | undefined>} localEnv
 * @param {Record<string, string | undefined>} productionEnv
 */
export function evaluateEnvSeparation(localEnv, productionEnv) {
  const result = evaluateEnvPolicy("runtime", localEnv, productionEnv);
  return {
    ok: result.ok,
    problems: result.problems,
    localRef: result.localRef,
    productionRef: result.productionRef,
    sharesProductionDb: result.sharesProductionDb,
    warnings: result.warnings,
  };
}

/**
 * True when the env targets the known production Supabase project.
 * @param {Record<string, string | undefined>} env
 * @param {string | null} productionRef
 */
export function isProductionDatabaseTarget(env, productionRef) {
  const ref = resolveDatabaseProjectRef(env);
  if (!ref || !productionRef) return false;
  return ref === productionRef.toLowerCase();
}
