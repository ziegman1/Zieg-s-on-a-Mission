import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SHARED_PRODUCTION_DB_ACK,
  evaluateEnvPolicy,
  evaluateEnvSeparation,
  extractSupabaseProjectRef,
  resolveZoamEnv,
} from "./env-identity.mjs";

const sharedLocal = {
  ZOAM_ENV: "development",
  DATABASE_URL:
    "postgresql://postgres.prodref:pw@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true",
  DIRECT_URL: "postgresql://postgres:pw@db.prodref.supabase.co:5432/postgres",
  NEXT_PUBLIC_SUPABASE_URL: "https://prodref.supabase.co",
};

const production = {
  PRODUCTION_SUPABASE_PROJECT_REF: "prodref",
  DATABASE_URL:
    "postgresql://postgres.prodref:pw@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true",
  DIRECT_URL: "postgresql://postgres:pw@db.prodref.supabase.co:5432/postgres",
};

describe("env-identity", () => {
  it("extracts project refs from pooler, direct, and API URLs", () => {
    assert.equal(
      extractSupabaseProjectRef(
        "postgresql://postgres.abc123:pw@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true",
      ),
      "abc123",
    );
    assert.equal(
      extractSupabaseProjectRef("postgresql://postgres:pw@db.abc123.supabase.co:5432/postgres"),
      "abc123",
    );
    assert.equal(extractSupabaseProjectRef("https://abc123.supabase.co"), "abc123");
  });

  it("blocks shared production DB for runtime without opt-in", () => {
    const result = evaluateEnvPolicy("runtime", sharedLocal, production);
    assert.equal(result.ok, false);
    assert.equal(result.sharesProductionDb, true);
  });

  it("allows shared production DB for runtime with explicit opt-in", () => {
    const result = evaluateEnvPolicy(
      "runtime",
      {
        ...sharedLocal,
        ZOAM_ALLOW_SHARED_PRODUCTION_DB: "1",
        ZOAM_SHARED_DB_ACK: SHARED_PRODUCTION_DB_ACK,
      },
      production,
    );
    assert.equal(result.ok, true);
    assert.ok(result.warnings.length > 0);
    assert.match(result.warnings[0], /PRODUCTION SUPABASE/i);
  });

  it("still blocks mutating commands against shared production DB even with opt-in", () => {
    const result = evaluateEnvPolicy(
      "mutating",
      {
        ...sharedLocal,
        ZOAM_ALLOW_SHARED_PRODUCTION_DB: "1",
        ZOAM_SHARED_DB_ACK: SHARED_PRODUCTION_DB_ACK,
      },
      production,
    );
    assert.equal(result.ok, false);
    assert.ok(result.problems.some((p) => /Mutating database commands/i.test(p)));
  });

  it("passes when local and production refs differ", () => {
    const result = evaluateEnvSeparation(
      {
        ZOAM_ENV: "development",
        DATABASE_URL:
          "postgresql://postgres.devref:pw@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true",
        DIRECT_URL: "postgresql://postgres:pw@db.devref.supabase.co:5432/postgres",
        NEXT_PUBLIC_SUPABASE_URL: "https://devref.supabase.co",
      },
      production,
    );
    assert.equal(result.ok, true);
    assert.equal(resolveZoamEnv({ ZOAM_ENV: "development" }), "development");
  });
});
