import { afterEach, describe, expect, it } from "vitest";
import {
  clearOneStoryAuthEmailMockOutbox,
  getOneStoryAuthEmailMockOutbox,
  sendOneStoryReaderMagicLinkEmail,
} from "./email";

describe("ONE STORY reader auth email", () => {
  afterEach(() => {
    clearOneStoryAuthEmailMockOutbox();
    delete process.env.ONE_STORY_EMAIL_DELIVERY_MODE;
    delete process.env.ONE_STORY_RESEND_API_KEY;
    delete process.env.ONE_STORY_AUTH_FROM;
    delete process.env.RESEND_API_KEY;
  });

  it("mocks delivery locally and never requires ZOAM Resend", async () => {
    process.env.ONE_STORY_EMAIL_DELIVERY_MODE = "mock";
    process.env.RESEND_API_KEY = "zoam-should-never-be-used";

    const sent = await sendOneStoryReaderMagicLinkEmail({
      to: "reader@example.com",
      verifyUrl: "https://onestoryjourney.com/sign-in/verify?token=abc",
      expiresMinutes: 20,
    });
    expect(sent).toEqual({ ok: true, mocked: true });
    expect(getOneStoryAuthEmailMockOutbox()).toHaveLength(1);
    expect(getOneStoryAuthEmailMockOutbox()[0]?.to).toBe("reader@example.com");
  });

  it("keeps non-production outbound safeguards (mock when key absent)", async () => {
    delete process.env.ONE_STORY_RESEND_API_KEY;
    const sent = await sendOneStoryReaderMagicLinkEmail({
      to: "reader@example.com",
      verifyUrl: "https://onestoryjourney.com/sign-in/verify?token=abc",
      expiresMinutes: 20,
    });
    expect(sent).toEqual({ ok: true, mocked: true });
  });
});
