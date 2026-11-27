import { afterEach, describe, expect, it, vi } from "vitest";
import { authorizeOneStoryOwnerTesting } from "./authorize";
import {
  getOneStoryOwnerTestingConfigError,
  getOwnerTestingAuthRedemptionBlockReason,
  isEmailOnOwnerTestingAllowlist,
  isOneStoryOwnerTestingEnabled,
  isOwnerTestingAuthAllowlistOnly,
} from "./config";
import { isAllowedOneStoryStandalonePath, mapStandalonePathToInternal } from "../site";

afterEach(() => {
  vi.unstubAllEnvs();
  delete process.env.ONE_STORY_OWNER_TESTING_ENABLED;
  delete process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST;
  delete process.env.ONE_STORY_OWNER_TESTING_AUTH_ALLOWLIST_ONLY;
  delete process.env.ONE_STORY_OWNER_TESTING_FIXTURE_DAY;
  delete process.env.ONE_STORY_OWNER_TESTING_FIXTURE_DAYS;
  delete process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE;
  delete process.env.ZOAM_ENV;
  delete process.env.VERCEL_ENV;
});

describe("ONE STORY owner testing", () => {
  it("is disabled by default", () => {
    expect(isOneStoryOwnerTestingEnabled()).toBe(false);
    expect(getOneStoryOwnerTestingConfigError()).toMatch(/disabled/i);
  });

  it("requires a non-empty allowlist when enabled", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "";
    expect(getOneStoryOwnerTestingConfigError()).toMatch(/ALLOWLIST/i);
  });

  it("authorizes only allowlisted authenticated sessions", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "owner@example.com";
    expect(isEmailOnOwnerTestingAllowlist("Owner@Example.com")).toBe(true);
    expect(isEmailOnOwnerTestingAllowlist("other@example.com")).toBe(false);

    expect(authorizeOneStoryOwnerTesting(null).ok).toBe(false);
    expect(
      authorizeOneStoryOwnerTesting({
        readerId: "r1",
        email: "other@example.com",
        exp: Date.now() / 1000 + 60,
        sessionId: "s1",
      }).ok,
    ).toBe(false);
    const ok = authorizeOneStoryOwnerTesting({
      readerId: "r1",
      email: "owner@example.com",
      exp: Date.now() / 1000 + 60,
      sessionId: "s1",
    });
    expect(ok.ok).toBe(true);
  });

  it("defaults to auth allowlist-only when owner testing is on", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    expect(isOwnerTestingAuthAllowlistOnly()).toBe(true);
    process.env.ONE_STORY_OWNER_TESTING_AUTH_ALLOWLIST_ONLY = "0";
    expect(isOwnerTestingAuthAllowlistOnly()).toBe(false);
  });

  it("does not grant access from query-string alone (no session)", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "owner@example.com";
    // Simulates ?owner=1 or similar — still no session ⇒ unauthorized.
    const denied = authorizeOneStoryOwnerTesting(undefined);
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.status).toBe(401);
  });

  it("blocks redemption when allowlist changes between issue and redeem", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_OWNER_TESTING_AUTH_ALLOWLIST_ONLY = "1";
    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "owner@example.com";
    expect(getOwnerTestingAuthRedemptionBlockReason("owner@example.com")).toBe(null);

    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "other@example.com";
    expect(getOwnerTestingAuthRedemptionBlockReason("owner@example.com")).toBe(
      "not_allowlisted",
    );
  });

  it("fails closed on redemption when allowlist is empty", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_OWNER_TESTING_AUTH_ALLOWLIST_ONLY = "1";
    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "";
    expect(getOwnerTestingAuthRedemptionBlockReason("anyone@example.com")).toBe(
      "allowlist_empty",
    );
  });

  it("does not let an authenticated non-allowlisted session use owner-testing routes", () => {
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "owner@example.com";
    const denied = authorizeOneStoryOwnerTesting({
      readerId: "r-stranger",
      email: "stranger@example.com",
      exp: Date.now() / 1000 + 60,
      sessionId: "s-stranger",
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.status).toBe(403);
  });

  it("rejects production mock persistence while owner testing is enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.ONE_STORY_OWNER_TESTING_ENABLED = "1";
    process.env.ONE_STORY_OWNER_TESTING_ALLOWLIST = "owner@example.com";
    process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE = "mock";
    expect(getOneStoryOwnerTestingConfigError()).toMatch(/mock/i);
  });

  it("allows owner-testing paths on standalone host allowlist", () => {
    expect(isAllowedOneStoryStandalonePath("/owner-testing")).toBe(true);
    expect(isAllowedOneStoryStandalonePath("/owner-testing/day/001")).toBe(true);
    expect(mapStandalonePathToInternal("/owner-testing")).toBe(
      "/one-story/owner-testing",
    );
    expect(mapStandalonePathToInternal("/owner-testing/day/001")).toBe(
      "/one-story/owner-testing/day/001",
    );
  });

  it("defaults owner-testing fixtures to days 1 and 2", async () => {
    const {
      getOneStoryOwnerTestingFixtureDay,
      getOneStoryOwnerTestingFixtureDays,
    } = await import("./config");
    expect(getOneStoryOwnerTestingFixtureDays()).toEqual([1, 2]);
    expect(getOneStoryOwnerTestingFixtureDay()).toBe(1);

    process.env.ONE_STORY_OWNER_TESTING_FIXTURE_DAY = "7";
    expect(getOneStoryOwnerTestingFixtureDays()).toEqual([7]);

    delete process.env.ONE_STORY_OWNER_TESTING_FIXTURE_DAY;
    process.env.ONE_STORY_OWNER_TESTING_FIXTURE_DAYS = "1,2,2,9";
    expect(getOneStoryOwnerTestingFixtureDays()).toEqual([1, 2, 9]);
  });
});

describe("draft content exposure", () => {
  it("keeps public day paths distinct from owner-testing day paths", () => {
    expect(mapStandalonePathToInternal("/day/001")).toBe("/one-story/day/001");
    expect(mapStandalonePathToInternal("/owner-testing/day/001")).not.toBe(
      "/one-story/day/001",
    );
  });
});
