import { describe, expect, it } from "vitest";
import { isOneStoryPrelaunch } from "./prelaunch";

describe("isOneStoryPrelaunch", () => {
  it("is true for the public landing with no published parts", () => {
    expect(isOneStoryPrelaunch([])).toBe(true);
    expect(isOneStoryPrelaunch([], "public")).toBe(true);
  });

  it("is false once published parts exist", () => {
    expect(isOneStoryPrelaunch([{ id: "p1" }])).toBe(false);
  });

  it("does not replace admin preview empty states", () => {
    expect(isOneStoryPrelaunch([], "preview")).toBe(false);
  });
});
