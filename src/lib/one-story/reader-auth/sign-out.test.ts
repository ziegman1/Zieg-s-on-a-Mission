import { afterEach, describe, expect, it, vi } from "vitest";

const updateMany = vi.fn();
const findUnique = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    oneStoryReaderSession: {
      updateMany: (...args: unknown[]) => updateMany(...args),
      findUnique: (...args: unknown[]) => findUnique(...args),
    },
  },
}));

const cookieGet = vi.fn();
const cookieSet = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: cookieGet,
    set: cookieSet,
  }),
}));

afterEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  delete process.env.ONE_STORY_READER_AUTH_SECRET;
});

describe("sign-out server revoke", () => {
  it("revokes the cookie session server-side before clearing the cookie", async () => {
    process.env.ONE_STORY_READER_AUTH_SECRET =
      "test-one-story-reader-secret-phase-4b1!!";
    const { createReaderSessionToken, signOutOneStoryReaderSession } =
      await import("./session");
    const token = createReaderSessionToken({
      sessionId: "sess_to_revoke",
      readerId: "reader_1",
      email: "owner@example.com",
    });
    expect(token).toBeTruthy();
    cookieGet.mockReturnValue({ value: token });
    updateMany.mockResolvedValue({ count: 1 });

    const result = await signOutOneStoryReaderSession();
    expect(result.ok).toBe(true);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "sess_to_revoke", revokedAt: null },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }),
    );
    expect(cookieSet).toHaveBeenCalled();
  });

  it("does not clear the cookie when revoke fails", async () => {
    process.env.ONE_STORY_READER_AUTH_SECRET =
      "test-one-story-reader-secret-phase-4b1!!";
    const { createReaderSessionToken, signOutOneStoryReaderSession } =
      await import("./session");
    const token = createReaderSessionToken({
      sessionId: "sess_fail",
      readerId: "reader_1",
      email: "owner@example.com",
    });
    cookieGet.mockReturnValue({ value: token });
    updateMany.mockRejectedValue(new Error("db down"));

    const result = await signOutOneStoryReaderSession();
    expect(result.ok).toBe(false);
    expect(cookieSet).not.toHaveBeenCalled();
  });
});
