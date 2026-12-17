import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";

function initialized(type?: string) {
  const api = new Scorm2004API({ autocommit: false, logLevel: 5 });
  expect(api.Initialize("")).toBe("true");
  if (type) {
    expect(api.SetValue("cmi.interactions.0.id", "q1")).toBe("true");
    expect(api.SetValue("cmi.interactions.0.type", type)).toBe("true");
  }
  return api;
}

function roundTrip(api: Scorm2004API, path: string, value: string) {
  const result = api.SetValue(path, value);
  expect([result, api.GetLastError()]).toEqual(["true", "0"]);
  expect(api.GetValue(path)).toBe(value);
}

describe("SCORM 2004 smallest permitted maximum", () => {
  it.each([
    ["cmi.location", 1000],
    ["cmi.suspend_data", 64000],
    ["adl.data.0.store", 64000],
    ["cmi.comments_from_learner.0.comment", 4000],
    ["cmi.comments_from_learner.0.location", 250],
  ] as const)("preserves %s at and above the SPM", (path, spm) => {
    const api = initialized();
    for (const value of [
      "x".repeat(spm),
      "x".repeat(spm + 1),
      "😀".repeat(spm),
      "x".repeat(100000),
    ]) {
      roundTrip(api, path, value);
    }
  });

  describe.each(["learner_response", "correct_responses.0.pattern"])("%s", (field) => {
    const path = "cmi.interactions.0." + field;
    it.each([
      ["choice", 4000, "", ""],
      ["fill-in", 250, "{lang=en}", ""],
      ["long-fill-in", 4000, "{lang=en}", ""],
      ["matching", 250, "", "[.]b"],
      ["matching", 250, "a[.]", ""],
      ["performance", 250, "", "[.]answer"],
      ["performance", 250, "step[.]", ""],
      ["sequencing", 250, "", ""],
      ["likert", 250, "", ""],
      ["other", 4000, "", ""],
    ] as const)(
      "preserves %s text at and above %i characters (%s, %s)",
      (type, spm, prefix, suffix) => {
        for (const size of [spm, spm + 1, 100000]) {
          roundTrip(initialized(type), path, prefix + "x".repeat(size) + suffix);
        }
      },
    );

    it.each(["fill-in", "long-fill-in", "other", "performance"])(
      "preserves supplementary characters in %s",
      (type) => {
        roundTrip(
          initialized(type),
          path,
          (type === "performance" ? "s[.]" : "") + "😀".repeat(4000),
        );
      },
    );

    it.each([
      ["choice", 36, ""],
      ["fill-in", 10, ""],
      ["matching", 36, "[.]b"],
      ["performance", 250, "[.]answer"],
      ["sequencing", 36, ""],
    ] as const)("preserves %s lists at and above %i items", (type, spm, suffix) => {
      for (const count of [spm, spm + 1, 1000]) {
        const value = Array.from({ length: count }, (_, i) => "a" + i + suffix).join("[,]");
        roundTrip(initialized(type), path, value);
      }
    });
  });

  it("reloads long suspend data after commit", () => {
    const api = initialized();
    const value = "😀".repeat(65000);
    roundTrip(api, "cmi.suspend_data", value);
    expect(api.Commit("")).toBe("true");
    const next = new Scorm2004API({});
    next.loadFromJSON(JSON.parse(JSON.stringify(api.renderCommitCMI(false))), "");
    expect(next.Initialize("")).toBe("true");
    expect(next.GetValue("cmi.suspend_data")).toBe(value);
  });
});
