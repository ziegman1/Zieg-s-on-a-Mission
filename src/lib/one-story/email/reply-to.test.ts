import { afterEach, describe, expect, it } from "vitest";
import { getOneStoryEmailReplyTo } from "@/lib/one-story/email/reply-to";

describe("getOneStoryEmailReplyTo", () => {
  afterEach(() => {
    delete process.env.ONE_STORY_EMAIL_REPLY_TO;
  });

  it("defaults to the monitored support mailbox", () => {
    delete process.env.ONE_STORY_EMAIL_REPLY_TO;
    expect(getOneStoryEmailReplyTo()).toBe("support@onestoryjourney.com");
  });

  it("uses the configured override when set", () => {
    process.env.ONE_STORY_EMAIL_REPLY_TO = "  custom@example.com  ";
    expect(getOneStoryEmailReplyTo()).toBe("custom@example.com");
  });
});
