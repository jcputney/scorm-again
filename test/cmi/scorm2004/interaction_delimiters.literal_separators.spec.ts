import { describe, expect, it } from "vitest";
import {
  splitDelimited,
  splitFirstDelimited,
} from "../../../src/cmi/scorm2004/interaction_delimiters";

describe("SCORM 2004 interaction delimiters", () => {
  it.each([splitDelimited, splitFirstDelimited])(
    "%s preserves data when the delimiter is disabled or empty",
    (split) => {
      expect(split("source.target", "")).toEqual(["source.target"]);
      expect(split("source.target", "[]")).toEqual(["source.target"]);
      expect(split("source.target", "[.]", false)).toEqual(["source.target"]);
    },
  );

  it("splits the first legacy separator and unescapes literal separators on both sides", () => {
    const pattern = String.raw`step\.name.3\.14.more`;

    expect(splitFirstDelimited(pattern, "[.]")).toEqual(["step.name", "3.14.more"]);
    expect(splitDelimited(pattern, "[.]")).toEqual(["step.name", "3.14", "more"]);
  });
});
