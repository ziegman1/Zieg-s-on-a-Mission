import { describe, expect, it } from "vitest";
import {
  formatDayNumber,
  isCanonicalDayParam,
  oneStoryDayPath,
  parseDayNumberParam,
} from "./day-url";

describe("day-url", () => {
  it("zero-pads day numbers under 1000", () => {
    expect(formatDayNumber(1)).toBe("001");
    expect(formatDayNumber(42)).toBe("042");
    expect(formatDayNumber(1000)).toBe("1000");
    expect(oneStoryDayPath(7)).toBe("/one-story/day/007");
  });

  it("parses day params", () => {
    expect(parseDayNumberParam("001")).toBe(1);
    expect(parseDayNumberParam("12")).toBe(12);
    expect(parseDayNumberParam("0")).toBeNull();
    expect(parseDayNumberParam("abc")).toBeNull();
  });

  it("detects canonical zero-padded segments", () => {
    expect(isCanonicalDayParam("001", 1)).toBe(true);
    expect(isCanonicalDayParam("1", 1)).toBe(false);
    expect(isCanonicalDayParam("01", 1)).toBe(false);
    expect(isCanonicalDayParam("1000", 1000)).toBe(true);
  });
});
