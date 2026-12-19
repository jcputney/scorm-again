import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import type { ActivitySettings } from "../../src/types/sequencing_types";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";

const leaf = (id: string): ActivitySettings => ({ id, title: id });
const controls = { flow: true, choice: true };
const map = { targetObjectiveID: "G" };
const reader = { objectiveID: "read", mapInfo: [map] };
const a = { ...leaf("a"), primaryObjective: reader };
const writer = {
  ...leaf("writer"),
  deliveryControls: { objectiveSetByContent: true },
  primaryObjective: {
    objectiveID: "write",
    mapInfo: [
      {
        ...map,
        readSatisfiedStatus: false,
        readNormalizedMeasure: false,
        writeSatisfiedStatus: true,
        writeNormalizedMeasure: true,
      },
    ],
  },
};
const create = (children: ActivitySettings[]) =>
  new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: { activityTree: { ...leaf("root"), sequencingControls: controls, children } },
  });
function start(...children: ActivitySettings[]) {
  const api = create(children);
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api;
}
function finish(api: Scorm2004API, target?: string, status?: string, score?: string) {
  if (status) expect(api.SetValue("cmi.success_status", status)).toBe("true");
  if (score) expect(api.SetValue("cmi.score.scaled", score)).toBe("true");
  if (target) expect(api.SetValue("adl.nav.request", "{target=" + target + "}choice")).toBe("true");
  expect(api.Terminate("")).toBe("true");
  if (target) {
    api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.adl.sequencing.activityTree.currentActivity?.id).toBe(target);
  }
}
const objective = (api: Scorm2004API) =>
  api.adl.sequencing.activityTree.getActivity("a")!.getObjectiveById("read")!.objective;

describe("shared objective fallback (SN 4.2.1.7)", () => {
  it.each([true, false])(
    "keeps the local result with default reads and writeSatisfiedStatus=%s",
    (writeSatisfiedStatus) => {
      const api = start(
        { ...a, primaryObjective: { ...reader, mapInfo: [{ ...map, writeSatisfiedStatus }] } },
        leaf("b"),
      );
      finish(api, "b", "passed", "0.9");
      finish(api, undefined, "passed", "0.5");
      expect(api.getActivityTrackingData("root")?.score).toBeCloseTo(0.7);
      expect(api.getActivityTrackingData("a")?.score).toBe(0.9);
      expect(api.renderCommitObject(true).successStatus).toBe("passed");
    },
  );

  it("uses own progress for completion when shared progress is unknown", () => {
    const api = start({
      ...a,
      primaryObjective: { ...reader, mapInfo: [{ ...map, readProgressMeasure: true }] },
      completionThreshold: { completedByMeasure: true, minProgressMeasure: 0.5 },
    });
    expect(api.SetValue("cmi.progress_measure", "0.8")).toBe("true");
    finish(api);
    expect(objective(api).progressMeasureStatus).toBe(true);
    expect(api.getActivityTrackingData("a")).toMatchObject({
      progressMeasure: 0.8,
      completionStatus: "completed",
    });
  });

  it("prefers known shared status and score", () => {
    const api = start(writer, a);
    finish(api, "a", "passed", "0.9");
    finish(api, undefined, "failed", "0.2");
    expect(objective(api)).toMatchObject({
      satisfiedStatusKnown: true,
      satisfiedStatus: true,
      measureStatus: true,
      normalizedMeasure: 0.9,
    });
  });

  it.each([
    { secondary: false, open: false, restore: "no" },
    { secondary: false, open: true, restore: "no" },
    { secondary: true, open: true, restore: "no" },
    { secondary: false, open: true, restore: "full" },
    { secondary: true, open: true, restore: "full" },
    { secondary: false, open: true, restore: "without sequencing" },
    { secondary: true, open: true, restore: "without sequencing" },
  ])(
    "drops stale satisfaction but keeps the unreported score (secondary=$secondary, open=$open, restore=$restore)",
    ({ secondary, open, restore }) => {
      const children = [writer, secondary ? { ...leaf("a"), objectives: [reader] } : a, leaf("b")];
      let api = start(...children);
      finish(api, open ? "a" : "b", "passed", "0.9");
      if (open) {
        const index = Array.from(
          { length: Number(api.GetValue("cmi.objectives._count")) },
          (_, i) => i,
        ).find((i) => api.GetValue("cmi.objectives." + i + ".id") === "read");
        expect(api.GetValue("cmi.objectives." + index + ".success_status")).toBe("passed");
        expect(api.GetValue("cmi.objectives." + index + ".score.scaled")).toBe("0.9");
      }
      finish(api, "writer");
      expect(objective(api)).toMatchObject({
        satisfiedStatusKnown: true,
        satisfiedStatus: true,
        measureStatus: true,
        normalizedMeasure: 0.9,
      });
      if (restore !== "no") {
        const saved = JSON.parse(api.serializeSequencingState());
        if (restore === "without sequencing") delete saved.sequencing;
        api = create(children);
        expect(api.deserializeSequencingState(JSON.stringify(saved))).toBe(true);
        expect(api.Initialize("")).toBe("true");
      }
      finish(api, "b", "unknown");
      expect(objective(api)).toMatchObject({
        satisfiedStatusKnown: false,
        measureStatus: true,
        normalizedMeasure: 0.9,
      });
    },
  );

  it("starts a silent new attempt without the earlier local result", () => {
    const api = start({ ...a, deliveryControls: { objectiveSetByContent: true } }, leaf("b"));
    finish(api, "b", "passed", "0.9");
    finish(api, "a");
    finish(api);
    expect(objective(api)).toMatchObject({ satisfiedStatusKnown: false, measureStatus: false });
  });

  it("derives satisfaction from the local score when the shared measure is unknown", () => {
    const api = start({
      ...a,
      primaryObjective: { ...reader, satisfiedByMeasure: true, minNormalizedMeasure: 0.8 },
    });
    finish(api, undefined, undefined, "0.9");
    expect(api.renderCommitObject(true).successStatus).toBe("passed");
    expect(objective(api).measureStatus).toBe(true);
  });

  it("keeps fresh cluster rollups after each child reports", () => {
    const api = start({ ...a, sequencingControls: controls, children: [leaf("one"), leaf("two")] });
    finish(api, "two", "passed", "0.9");
    expect(api.getActivityTrackingData("a")).toMatchObject({
      score: 0.45,
      successStatus: "unknown",
    });
    finish(api, undefined, "passed", "0.5");
    expect(api.getActivityTrackingData("a")).toMatchObject({ score: 0.7, successStatus: "passed" });
  });

  it("clears the pass of a cluster when its own score becomes unknown", () => {
    const byMeasure = { ...reader, satisfiedByMeasure: true, minNormalizedMeasure: 0.4 };
    const children = [leaf("one"), leaf("two")];
    const api = start({
      ...a,
      primaryObjective: byMeasure,
      sequencingControls: controls,
      children,
    });
    finish(api, "two", undefined, "0.9");
    expect(objective(api).satisfiedStatus).toBe(true);
    finish(api, "one");
    finish(api, "two");
    expect(objective(api)).toMatchObject({ satisfiedStatusKnown: false, measureStatus: false });
    expect(api.adl.sequencing.activityTree.getActivity("a")?.objectiveSatisfiedStatusKnown).toBe(
      false,
    );
  });

  it.each([
    { secondary: false, second: "passed" },
    { secondary: true, second: "passed" },
    { secondary: false, second: "" },
  ])(
    "keeps the score when a resumed SCO reports no score (secondary=$secondary, '$second')",
    ({ secondary, second }) => {
      const api = start(secondary ? { ...leaf("a"), objectives: [reader] } : a, leaf("b"));
      const report = (status: string, score?: string) => {
        const row = secondary ? "cmi.objectives.0." : "cmi.";
        if (status) expect(api.SetValue(row + "success_status", status)).toBe("true");
        if (score) expect(api.SetValue(row + "score.scaled", score)).toBe("true");
        expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
      };
      report("failed", "0.6");
      finish(api, "b");
      finish(api, "a");
      report(second);
      finish(api, "b");
      expect(objective(api)).toMatchObject({
        satisfiedStatus: second === "passed",
        measureStatus: true,
        normalizedMeasure: 0.6,
      });
    },
  );

  it.each([RuleConditionType.SATISFIED, RuleConditionType.OBJECTIVE_MEASURE_KNOWN])(
    "predicts Choice disabled by local %s",
    (condition) => {
      const api = start(
        {
          ...a,
          sequencingRules: {
            preConditionRules: [{ action: RuleActionType.DISABLED, conditions: [{ condition }] }],
          },
        },
        leaf("b"),
      );
      finish(api, "b", "passed", "0.9");
      const prediction = api.GetValue("adl.nav.request_valid.choice.{target=a}");
      const allowed = api.processNavigationRequest("choice", "a");
      expect(prediction).toBe(String(allowed));
      expect(allowed).toBe(false);
    },
  );
});
