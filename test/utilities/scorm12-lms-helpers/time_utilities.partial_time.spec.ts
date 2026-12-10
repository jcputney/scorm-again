import { describe, expect, it } from "vitest";
import {
  addScormTime,
  parseScormTime,
} from "../../../src/utilities/scorm12-lms-helpers/time_utilities";

describe("SCORM 1.2 time with omitted components", () => {
  it("retains the populated fields when old records have blank time components", () => {
    expect(parseScormTime(":02:03.50")).toBe(123.5);
    expect(parseScormTime("01::03")).toBe(3603);
    expect(parseScormTime("01:02:")).toBe(3720);
    expect(parseScormTime(":30.25")).toBe(30.25);
    expect(parseScormTime("02:")).toBe(120);
  });

  it("leaves the accumulated time unchanged when a record lacks a colon", () => {
    expect(addScormTime("0001:15:30.25", "incomplete")).toBe("0001:15:30.25");
  });
});
