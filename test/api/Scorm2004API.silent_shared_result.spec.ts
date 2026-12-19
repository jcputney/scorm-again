import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";

function create({ read = false, content = true, byMeasure = false } = {}) {
  return new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: {
        id: "root",
        title: "root",
        sequencingControls: { flow: true, choice: true },
        children: [
          {
            id: "test",
            title: "test",
            deliveryControls: { objectiveSetByContent: content, completionSetByContent: content },
            primaryObjective: {
              objectiveID: "result",
              satisfiedByMeasure: byMeasure,
              minNormalizedMeasure: 0.8,
              mapInfo: [
                {
                  targetObjectiveID: "shared",
                  readSatisfiedStatus: read,
                  readNormalizedMeasure: read,
                  readCompletionStatus: read,
                  readProgressMeasure: read,
                  writeSatisfiedStatus: true,
                  writeNormalizedMeasure: true,
                  writeProgressMeasure: true,
                  writeCompletionStatus: true,
                  writeRawScore: true,
                  writeMinScore: true,
                  writeMaxScore: true,
                },
              ],
            },
          },
          {
            id: "lesson",
            title: "lesson",
            primaryObjective: {
              objectiveID: "check",
              mapInfo: [{ targetObjectiveID: "shared", readSatisfiedStatus: true }],
            },
            sequencingRules: {
              preConditionRules: [
                {
                  action: RuleActionType.SKIP,
                  conditions: [{ condition: RuleConditionType.SATISFIED }],
                },
              ],
            },
          },
          { id: "end", title: "end" },
        ],
      },
    },
  });
}
function start(options?: Parameters<typeof create>[0]) {
  const api = create(options);
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api;
}
function set(api: Scorm2004API, key: string, value: string) {
  expect(api.SetValue(key, value), key).toBe("true");
}
function finish(api: Scorm2004API, request = "continue") {
  set(api, "adl.nav.request", request);
  expect(api.Terminate("")).toBe("true");
}
const shared = (api: Scorm2004API) =>
  api.adl.sequencing.overallSequencingProcess!.getGlobalObjectiveMap().get("shared");
const pass = {
  satisfiedStatusKnown: true,
  satisfiedStatus: true,
  normalizedMeasureKnown: true,
  normalizedMeasure: 0.9,
};
function retry(options?: Parameters<typeof create>[0], status = "passed") {
  const api = start(options);
  set(api, "cmi.success_status", status);
  set(api, "cmi.score.scaled", "0.9");
  set(api, "cmi.completion_status", "completed");
  set(api, "cmi.progress_measure", "0.7");
  finish(api, "{target=end}choice");
  expect(shared(api)).toMatchObject({ ...pass, satisfiedStatus: status === "passed" });
  api.reset();
  expect(api.Initialize("")).toBe("true");
  finish(api, "{target=test}choice");
  api.reset();
  expect(api.Initialize("")).toBe("true");
  expect(api.getSequencingState().currentActivity.id).toBe("test");
  return api;
}

/** @spec SCORM 2004 4th Ed. SN-4-19, ADL Note on write objective maps. */
describe("shared results on a new attempt", () => {
  it.each([false, true])("skips the lesson after a silent retry (read=%s)", (read) => {
    const api = retry({ read });
    finish(api);
    expect(shared(api)).toMatchObject({
      ...pass,
      completionStatusKnown: true,
      completionStatus: "completed",
      progressMeasureKnown: true,
      progressMeasure: 0.7,
    });
    expect(api.getSequencingState().currentActivity.id).toBe("end");
  });
  it("writes default satisfaction but keeps the score", () => {
    const api = retry({ content: false }, "failed");
    finish(api);
    expect(shared(api)).toMatchObject(pass);
  });
  it("keeps satisfaction when only a score is reported", () => {
    const api = retry();
    set(api, "cmi.score.scaled", "0.2");
    finish(api);
    expect(shared(api)).toMatchObject({ ...pass, normalizedMeasure: 0.2 });
  });
  it("keeps the score when only failure is reported", () => {
    const api = retry();
    set(api, "cmi.success_status", "failed");
    finish(api);
    expect(shared(api)).toMatchObject({ ...pass, satisfiedStatus: false });
  });
  it("keeps measure-based satisfaction without a new score", () => {
    const api = retry({ byMeasure: true });
    finish(api);
    expect(shared(api)).toMatchObject(pass);
  });
  it("keeps both fields on LMS navigation", () => {
    const api = retry();
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(shared(api)).toMatchObject(pass);
    expect(api.getSequencingState().currentActivity.id).toBe("end");
  });
  it.each([
    ["cmi", false],
    ["cmi.objectives.0", true],
    ["cmi.objectives.0", false],
  ] as const)("clears only explicit unknowns on %s (read=%s)", (prefix, read) => {
    const api = retry({ read });
    if (prefix !== "cmi") expect(api.GetValue(prefix + ".id")).toBe("result");
    set(api, prefix + ".success_status", "unknown");
    set(api, prefix + ".completion_status", "unknown");
    finish(api);
    expect(shared(api)).toMatchObject({
      satisfiedStatusKnown: false,
      completionStatusKnown: false,
      normalizedMeasureKnown: true,
      normalizedMeasure: 0.9,
    });
  });
  it.each(["cmi", "cmi.objectives.0"])("writes zero progress on %s", (prefix) => {
    const api = start();
    if (prefix !== "cmi") expect(api.GetValue(prefix + ".id")).toBe("result");
    set(api, prefix + ".progress_measure", "0");
    finish(api);
    expect(shared(api)).toMatchObject({ progressMeasureKnown: true, progressMeasure: 0 });
  });
  it.each(["cmi", "cmi.objectives.0"])("writes zero scores on %s", (prefix) => {
    const api = start();
    if (prefix !== "cmi") expect(api.GetValue(prefix + ".id")).toBe("result");
    for (const field of ["scaled", "raw", "min", "max"]) set(api, prefix + ".score." + field, "0");
    finish(api);
    expect(shared(api)).toMatchObject({
      normalizedMeasureKnown: true,
      normalizedMeasure: 0,
      rawScoreKnown: true,
      rawScore: "0",
      minScoreKnown: true,
      minScore: "0",
      maxScoreKnown: true,
      maxScore: "0",
    });
  });
  it("clears an explicitly unknown status but keeps automatic completion", () => {
    const api = retry({ content: false });
    set(api, "cmi.success_status", "unknown");
    set(api, "cmi.completion_status", "unknown");
    finish(api);
    expect(shared(api)).toMatchObject({
      satisfiedStatusKnown: false,
      completionStatusKnown: true,
      completionStatus: "completed",
      normalizedMeasureKnown: true,
      normalizedMeasure: 0.9,
    });
  });
  it("does not publish a completion that nobody reported", () => {
    const api = start();
    set(api, "cmi.success_status", "failed");
    finish(api);
    expect(shared(api)).toMatchObject({ satisfiedStatusKnown: true, completionStatusKnown: false });
  });
  it.each([false, true])(
    "keeps shared completion when another SCO is silent (suspended=%s)",
    (exit) => {
      const map = [
        { targetObjectiveID: "shared", readCompletionStatus: false, writeCompletionStatus: true },
      ];
      const sco = (id: string) => ({
        id,
        title: id,
        deliveryControls: { completionSetByContent: true },
        primaryObjective: { objectiveID: id, mapInfo: map },
      });
      const api = new Scorm2004API({
        logLevel: LogLevelEnum.NONE,
        sequencing: {
          activityTree: {
            id: "root",
            title: "root",
            sequencingControls: { flow: true },
            children: [sco("one"), sco("two")],
          },
        },
      });
      api.processNavigationRequest("start");
      api.Initialize("");
      set(api, "cmi.completion_status", "completed");
      finish(api);
      api.reset();
      api.Initialize("");
      if (exit) set(api, "cmi.exit", "suspend");
      api.Terminate("");
      expect(shared(api)).toMatchObject({
        completionStatusKnown: true,
        completionStatus: "completed",
      });
    },
  );
  it.each(["continue", "suspendAll"])(
    "keeps shared completion when an untracked SCO reports unknown (%s)",
    (request) => {
      const sco = (id: string, tracked: boolean) => ({
        id,
        title: id,
        deliveryControls: { tracked, completionSetByContent: true },
        primaryObjective: {
          objectiveID: id,
          mapInfo: [
            {
              targetObjectiveID: "shared",
              readCompletionStatus: false,
              writeCompletionStatus: true,
            },
          ],
        },
      });
      const api = new Scorm2004API({
        logLevel: LogLevelEnum.NONE,
        sequencing: {
          activityTree: {
            id: "root",
            title: "root",
            sequencingControls: { flow: true },
            children: [sco("one", true), sco("two", false), sco("end", true)],
          },
        },
      });
      api.processNavigationRequest("start");
      api.Initialize("");
      set(api, "cmi.completion_status", "completed");
      finish(api);
      api.reset();
      api.Initialize("");
      expect(api.getSequencingState().currentActivity.id).toBe("two");
      set(api, "cmi.completion_status", "unknown");
      finish(api, request);
      expect(shared(api)).toMatchObject({
        completionStatusKnown: true,
        completionStatus: "completed",
      });
    },
  );
  it.each([
    ["cmi", "not attempted", "unknown"],
    ["cmi.objectives.0", "incomplete", "incomplete"],
  ])("clears shared completion but no status of the course on %s", (prefix, own, parent) => {
    const map = [
      { targetObjectiveID: "shared", readCompletionStatus: false, writeCompletionStatus: true },
    ];
    const sco = (id: string) => ({
      id,
      title: id,
      deliveryControls: { completionSetByContent: true },
      primaryObjective: { objectiveID: id, mapInfo: map },
    });
    const api = new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencing: {
        activityTree: {
          id: "root",
          title: "root",
          sequencingControls: { flow: true },
          children: [
            {
              id: "module",
              title: "module",
              sequencingControls: { flow: true },
              children: [sco("one"), sco("two")],
            },
            sco("end"),
          ],
        },
      },
    });
    api.processNavigationRequest("start");
    api.Initialize("");
    set(api, "cmi.completion_status", "incomplete");
    finish(api);
    api.reset();
    api.Initialize("");
    if (prefix !== "cmi") expect(api.GetValue(prefix + ".id")).toBe("two");
    set(api, prefix + ".completion_status", "unknown");
    finish(api);
    expect(shared(api)).toMatchObject({ completionStatusKnown: false });
    const [module] = api.getSequencingState().rootActivity.children;
    expect(module.children[1].completionStatus).toBe(own);
    expect(module.completionStatus).toBe(parent);
  });
  it.each(["cmi", "cmi.objectives.0"])(
    "clears explicit unknowns on Suspend All on %s",
    (prefix) => {
      const api = retry();
      if (prefix !== "cmi") expect(api.GetValue(prefix + ".id")).toBe("result");
      set(api, prefix + ".success_status", "unknown");
      set(api, prefix + ".completion_status", "unknown");
      finish(api, "suspendAll");
      expect(shared(api)).toMatchObject({
        satisfiedStatusKnown: false,
        completionStatusKnown: false,
        normalizedMeasure: 0.9,
      });
    },
  );
  it("keeps the statuses of a course without shared objectives", () => {
    const api = new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencing: {
        activityTree: {
          id: "root",
          title: "root",
          sequencingControls: { flow: true },
          children: [
            {
              id: "only",
              title: "only",
              deliveryControls: { completionSetByContent: true, objectiveSetByContent: true },
              primaryObjective: { objectiveID: "own" },
            },
          ],
        },
      },
    });
    api.processNavigationRequest("start");
    api.Initialize("");
    set(api, "cmi.objectives.0.success_status", "unknown");
    api.Terminate("");
    const { rootActivity } = api.getSequencingState();
    expect(rootActivity.completionStatus).toBe("unknown");
    expect(rootActivity.children[0].completionStatus).toBe("not attempted");
  });
  it("keeps the result through suspension and restore", () => {
    const api = retry();
    finish(api, "suspendAll");
    const restored = create();
    expect(restored.deserializeSequencingState(api.serializeSequencingState())).toBe(true);
    expect(restored.processNavigationRequest("resumeAll")).toBe(true);
    expect(restored.Initialize("")).toBe("true");
    finish(restored);
    expect(shared(restored)).toMatchObject(pass);
  });
});
