import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getProductionMockPersistenceError,
  isOneStoryProductionRuntime,
  mayUseConfiguredMockPersistence,
  resolveOneStoryPersistenceMode,
  shouldUseMockPersistence,
} from "./persistence-guards";
import { getJournalEncryptionConfigError } from "./journal/config";
import { getOneStorySubscriptionConfigError } from "./subscriptions/config";
import { getOneStoryDeliveryConfigError } from "./delivery/config";

afterEach(() => {
  vi.unstubAllEnvs();
  delete process.env.ONE_STORY_JOURNAL_ENABLED;
  delete process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE;
  delete process.env.ONE_STORY_JOURNAL_ENCRYPTION_KEY_V1;
  delete process.env.ONE_STORY_SUBSCRIPTIONS_ENABLED;
  delete process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE;
  delete process.env.ONE_STORY_PUBLIC_ORIGIN;
  delete process.env.ONE_STORY_DAILY_DELIVERY_ENABLED;
  delete process.env.ONE_STORY_DELIVERY_PERSISTENCE_MODE;
  delete process.env.ZOAM_ENV;
  delete process.env.VERCEL_ENV;
});

describe("ONE STORY persistence guards", () => {
  it("resolves explicit and default modes", () => {
    expect(resolveOneStoryPersistenceMode("mock")).toBe("mock");
    expect(resolveOneStoryPersistenceMode("database")).toBe("database");
    expect(resolveOneStoryPersistenceMode(undefined)).toBe(
      process.env.NODE_ENV === "test" ? "mock" : "database",
    );
  });

  it("rejects configured mock on production runtimes", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isOneStoryProductionRuntime()).toBe(true);
    expect(mayUseConfiguredMockPersistence("mock")).toBe(false);
    expect(shouldUseMockPersistence(false, "mock")).toBe(false);
    expect(shouldUseMockPersistence(true, "mock")).toBe(true); // admin forceMock
    expect(
      getProductionMockPersistenceError("ONE STORY journaling", "mock"),
    ).toMatch(/cannot use mock/i);
  });

  it("allows configured mock outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ZOAM_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "development");
    expect(isOneStoryProductionRuntime()).toBe(false);
    expect(mayUseConfiguredMockPersistence("mock")).toBe(true);
    expect(shouldUseMockPersistence(false, "mock")).toBe(true);
  });

  it("fails closed when journal is enabled with mock persistence in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.ONE_STORY_JOURNAL_ENABLED = "1";
    process.env.ONE_STORY_JOURNAL_PERSISTENCE_MODE = "mock";
    expect(getJournalEncryptionConfigError()).toMatch(/cannot use mock/i);
  });

  it("fails closed when subscriptions enabled with mock persistence in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.ONE_STORY_SUBSCRIPTIONS_ENABLED = "1";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_SUBSCRIPTION_PERSISTENCE_MODE = "mock";
    expect(getOneStorySubscriptionConfigError()).toMatch(/cannot use mock/i);
  });

  it("fails closed when delivery enabled with mock persistence in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.ONE_STORY_DAILY_DELIVERY_ENABLED = "1";
    process.env.ONE_STORY_PUBLIC_ORIGIN = "https://onestoryjourney.com";
    process.env.ONE_STORY_DELIVERY_PERSISTENCE_MODE = "mock";
    expect(getOneStoryDeliveryConfigError()).toMatch(/cannot use mock/i);
  });
});
