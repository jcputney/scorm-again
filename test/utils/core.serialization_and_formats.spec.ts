import { afterEach, describe, expect, it, vi } from "vitest";
import { scorm12_regex, scorm2004_regex } from "../../src/constants/regex";
import {
  addTwoDurations,
  flatten,
  formatMessage,
  getDurationAsSeconds,
  getTimeAsSeconds,
  isCorsSafelistedContentType,
  isCrossOriginUrl,
  unflatten,
  validateISO8601Duration,
} from "../../src/utilities/core";

describe("Core utility compatibility", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("round-trips indexed records and empty nested arrays through flattened data", () => {
    const payload = {
      interactions: [
        { id: "q0", objectives: [] },
        { id: "q1", objectives: ["o1"] },
      ],
    };
    const flattened = {
      "interactions[0].id": "q0",
      "interactions[0].objectives": [],
      "interactions[1].id": "q1",
      "interactions[1].objectives[0]": "o1",
    };

    expect(flatten(payload)).toEqual(flattened);
    expect(unflatten(flattened)).toEqual(payload);
    expect(unflatten({ "[0].id": "q0", "[1].id": "q1" })).toEqual([{ id: "q0" }, { id: "q1" }]);
    expect(unflatten({})).toEqual({});
  });

  it("accepts compiled time patterns and converts mixed duration units consistently", () => {
    const timespan = new RegExp(scorm2004_regex.CMITimespan);
    expect(getTimeAsSeconds("01:02:03.50", new RegExp(scorm12_regex.CMITimespan))).toBe(3723.5);
    expect(validateISO8601Duration("PT1.5S", timespan)).toBe(true);
    expect(getDurationAsSeconds("P1DT2H", timespan)).toBe(93600);
    expect(addTwoDurations("PT59S", "PT2S", timespan)).toBe("PT1M1S");
  });

  it("handles missing browser location and malformed URLs without throwing", () => {
    expect(isCrossOriginUrl("http://[")).toBe(false);
    vi.stubGlobal("location", undefined);
    expect(isCrossOriginUrl("https://example.test/commit")).toBe(false);
  });

  it("handles an empty content type and an unnamed log message", () => {
    expect(isCorsSafelistedContentType("")).toBe(false);
    expect(isCorsSafelistedContentType(" Text/Plain; charset=utf-8")).toBe(true);
    expect(formatMessage("", "Commit completed")).toBe("Commit completed");
  });
});
