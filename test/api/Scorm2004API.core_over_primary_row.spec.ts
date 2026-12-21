import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";

function create(byMeasure = false) {
  return new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    renderCommonCommitFields: true,
    sequencing: {
      activityTree: {
        id: "root",
        title: "root",
        sequencingControls: { flow: true },
        children: [
          {
            id: "a",
            title: "a",
            deliveryControls: { objectiveSetByContent: true, completionSetByContent: true },
            completionThreshold: { completedByMeasure: byMeasure, minProgressMeasure: 0.5 },
            primaryObjective: {
              objectiveID: "PO",
              satisfiedByMeasure: byMeasure,
              minNormalizedMeasure: 0.5,
              mapInfo: [
                {
                  targetObjectiveID: "shared",
                  writeSatisfiedStatus: true,
                  writeCompletionStatus: true,
                  writeNormalizedMeasure: true,
                  writeProgressMeasure: true,
                  writeRawScore: true,
                  writeMinScore: true,
                  writeMaxScore: true,
                },
              ],
            },
          },
        ],
      },
    },
  });
}
function start(byMeasure = false) {
  const api = create(byMeasure);
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api;
}
function set(api: Scorm2004API, key: string, value: string) {
  expect(api.SetValue(key, value), key).toBe("true");
}
function finish(api: Scorm2004API) {
  const render = vi.spyOn(api, "renderCommitObject");
  set(api, "adl.nav.request", "exitAll");
  expect(api.Terminate("")).toBe("true");
  return {
    activity: api.adl.sequencing.activityTree.getActivity("a")!,
    commit: render.mock.results.at(-1)?.value,
    shared: api.adl.sequencing.overallSequencingProcess!.getGlobalObjectiveMap().get("shared"),
  };
}
const core = {
  success_status: "passed",
  completion_status: "completed",
  "score.scaled": "0.9",
  progress_measure: "1",
};
const row = {
  success_status: "failed",
  completion_status: "incomplete",
  "score.scaled": "0.2",
  progress_measure: "0.3",
};
function report(api: Scorm2004API, primaryRow: boolean) {
  for (const [field, value] of Object.entries(primaryRow ? row : core)) {
    const key = (primaryRow ? "cmi.objectives.0." : "cmi.") + field;
    set(api, key, value);
  }
}
function check(api: Scorm2004API, expected: typeof core) {
  const { activity, commit, shared } = finish(api);
  const successStatus = expected.success_status;
  const completionStatus = expected.completion_status;
  const scaled = Number(expected["score.scaled"]);
  const progress = Number(expected.progress_measure);
  expect.soft(activity.successStatus).toBe(successStatus);
  expect.soft(activity.completionStatus).toBe(completionStatus);
  expect.soft(activity.objectiveNormalizedMeasure).toBe(scaled);
  expect.soft(activity.attemptCompletionAmount).toBe(progress);
  expect.soft(commit).toMatchObject({ successStatus, completionStatus, score: { scaled } });
  expect.soft(shared).toMatchObject({
    satisfiedStatus: successStatus === "passed",
    completionStatus,
    normalizedMeasure: scaled,
    progressMeasure: progress,
  });
}

describe("primary objective reports (SN 4.5.4)", () => {
  it.each(["core", "row"])("prefers core with %s written last", (last) => {
    const api = start();
    report(api, last === "core");
    report(api, last === "row");
    for (const [field, value] of Object.entries(row))
      expect(api.GetValue("cmi.objectives.0." + field)).toBe(value);
    check(api, core);
  });
  it.each(["core", "row"])("uses %s alone", (source) => {
    const api = start();
    report(api, source === "row");
    check(api, source === "row" ? row : core);
  });
  it("combines independent core and row reports", () => {
    const api = start();
    set(api, "cmi.success_status", "passed");
    set(api, "cmi.objectives.0.success_status", "unknown");
    set(api, "cmi.objectives.0.completion_status", "incomplete");
    set(api, "cmi.objectives.0.score.scaled", "0.2");
    set(api, "cmi.progress_measure", "1");
    check(api, { ...row, success_status: "passed", progress_measure: "1" });
  });
  it.each(["silent", "row"])("resumes with restored core values and %s content", (source) => {
    const first = start();
    report(first, false);
    set(first, "cmi.exit", "suspend");
    set(first, "adl.nav.request", "suspendAll");
    expect(first.Terminate("")).toBe("true");
    const api = create();
    expect(api.deserializeSequencingState(first.serializeSequencingState())).toBe(true);
    expect(api.processNavigationRequest("resumeAll")).toBe(true);
    api.loadFromJSON({
      entry: "resume",
      success_status: first.cmi.success_status,
      completion_status: first.cmi.completion_status,
      score: { scaled: first.cmi.score.scaled },
      progress_measure: first.cmi.progress_measure,
    });
    expect(api.Initialize("")).toBe("true");
    for (const [field, value] of Object.entries(core))
      expect(api.GetValue("cmi." + field)).toBe(value);
    if (source === "row") report(api, true);
    check(api, source === "row" ? row : core);
  });
  it("derives satisfaction and completion from the winning measures", () => {
    const api = start(true);
    for (const prefix of ["cmi.", "cmi.objectives.0."]) {
      set(api, prefix + "score.scaled", prefix === "cmi." ? "0.9" : "0.2");
      set(api, prefix + "progress_measure", prefix === "cmi." ? "1" : "0.3");
    }
    check(api, core);
  });
  it("clears both statuses on explicit core unknown", () => {
    const api = start();
    report(api, true);
    set(api, "cmi.success_status", "unknown");
    set(api, "cmi.completion_status", "unknown");
    const { activity, shared } = finish(api);
    expect(activity.successStatus).toBe("unknown");
    expect(activity.completionStatus).toBe("unknown");
    expect(shared).toMatchObject({ satisfiedStatusKnown: false, completionStatusKnown: false });
  });
  it("computes the measure from the winning score components", () => {
    const api = start(true);
    set(api, "cmi.score.raw", "80");
    set(api, "cmi.objectives.0.score.raw", "50");
    set(api, "cmi.objectives.0.score.min", "0");
    set(api, "cmi.objectives.0.score.max", "100");
    const { activity, shared } = finish(api);
    expect(activity.objectiveNormalizedMeasure).toBe(0.8);
    expect(activity.successStatus).toBe("passed");
    expect(shared).toMatchObject({ normalizedMeasure: 0.8, rawScore: "80", maxScore: "100" });
  });
  it("selects score components independently for write maps", () => {
    const api = start();
    for (const [field, value] of Object.entries({ scaled: "0.2", raw: "20", min: "0", max: "100" }))
      set(api, "cmi.objectives.0.score." + field, value);
    set(api, "cmi.score.raw", "90");
    set(api, "cmi.score.min", "10");
    set(api, "cmi.score.max", "110");
    expect(finish(api).shared).toMatchObject({
      normalizedMeasure: 0.2,
      rawScore: "90",
      minScore: "10",
      maxScore: "110",
    });
  });
});
