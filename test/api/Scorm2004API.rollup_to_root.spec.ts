import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import type { ActivitySettings } from "../../src/types/sequencing_types";
import { RollupProcess } from "../../src/cmi/scorm2004/sequencing/rollup_process";
import {
  RuleActionType,
  RuleConditionOperator,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";

function node(
  id: string,
  children: ActivitySettings[] = [],
  min?: number,
  weight = 1,
): ActivitySettings {
  return {
    id,
    title: id,
    sequencingControls: { flow: true, choice: true, objectiveMeasureWeight: weight },
    primaryObjective: {
      objectiveID: "o" + id,
      satisfiedByMeasure: min !== undefined,
      ...(min === undefined ? {} : { minNormalizedMeasure: min }),
    },
    ...(children.length ? { children } : {}),
  };
}
function player(activityTree: ActivitySettings) {
  return new Scorm2004API({ logLevel: LogLevelEnum.NONE, sequencing: { activityTree } });
}
function start(tree: ActivitySettings) {
  const api = player(tree);
  expect(api.processNavigationRequest("start")).toBe(true);
  return api;
}
function enter(api: Scorm2004API, id: string) {
  expect(api.Initialize("")).toBe("true");
  expect(api.adl.sequencing.activityTree.currentActivity?.id).toBe(id);
}
function finish(api: Scorm2004API, id: string, score: string | null, request: string) {
  enter(api, id);
  if (score !== null) expect(api.SetValue("cmi.score.scaled", score)).toBe("true");
  expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
  expect(api.SetValue("cmi.exit", "normal")).toBe("true");
  expect(api.SetValue("adl.nav.request", request)).toBe("true");
  expect(api.Terminate("")).toBe("true");
}
function result(api: Scorm2004API, score: number, passed: boolean, id = "R") {
  const activity = api.adl.sequencing.activityTree.getActivity(id)!;
  expect(activity.objectiveMeasureStatus).toBe(true);
  expect(activity.objectiveNormalizedMeasure).toBe(score);
  expect(activity.successStatus === "passed").toBe(passed);
  expect(activity.objectiveSatisfiedStatus).toBe(passed);
}
function course(deep = true) {
  const branch = (n: number) => (deep ? node("G" + n, [node("S" + n)]) : node("S" + n));
  return node("R", [node("M1", [branch(1), branch(3)]), node("M2", [branch(2)])], 0.7);
}
function retry(request: string, deep = true) {
  const api = start(course(deep));
  finish(api, "S1", "1", "{target=S2}choice");
  api.reset();
  finish(api, "S2", "1", "{target=S1}choice");
  // M1 averages 1 and 0, M2 contributes 1. R averages 0.5 and 1.
  result(api, 0.75, true);
  api.reset();
  finish(api, "S1", null, request);
  return api;
}

function weighted(weight: number, gate = false) {
  const children = [node("H", [], undefined, 1 - weight), node("L", [], undefined, weight)];
  // A zero-weight SCO lets us query request_valid during an active session.
  if (gate) children.push(node("menu", [], undefined, 0));
  const b = node("B", [node("G", children, 0)], 0);
  if (!gate) return node("R", [b], 0.8);
  const x = node("X", [b], 0.8);
  const map = {
    targetObjectiveID: "pass",
    readNormalizedMeasure: false,
    writeNormalizedMeasure: false,
  };
  x.primaryObjective!.mapInfo = [
    { ...map, readSatisfiedStatus: false, writeSatisfiedStatus: true },
  ];
  const q = node("Q");
  q.objectives = [
    {
      objectiveID: "gate",
      mapInfo: [{ ...map, readSatisfiedStatus: true, writeSatisfiedStatus: false }],
    },
  ];
  q.sequencingRules = {
    preConditionRules: [
      {
        action: RuleActionType.DISABLED,
        conditionCombination: "any",
        conditions: [
          {
            condition: RuleConditionType.SATISFIED,
            operator: RuleConditionOperator.NOT,
            referencedObjective: "gate",
          },
        ],
      },
    ],
  };
  return node("R", [x, q]);
}
function attempt(weight: number, initial: string, gate = false) {
  const api = start(weighted(weight, gate));
  finish(api, "H", "0.8", "continue");
  api.reset();
  finish(api, "L", initial, "{target=L}choice");
  api.reset();
  return api;
}

describe("rollup to the root", () => {
  for (const deep of [true, false]) {
    describe(deep ? "three cluster levels" : "two cluster levels (control)", () => {
      it.each(["exit", "exitAll", "suspendAll"])(
        "drops the previous score on an unscored retry with %s",
        (request) => {
          // M1 now contributes zero, M2 still contributes 1.
          result(retry(request, deep), 0.5, false);
        },
      );
    });
  }
  // With H fixed at 0.8, L at 0.79 lowers the mean by 0.01 times its weight.
  it.each([
    ["0.79", "0.8", 0.79995, 0.8, true],
    ["0.8", "0.79", 0.8, 0.79995, false],
  ] as const)(
    "crosses the root pass mark from L=%s to %s",
    (initial, next, before, after, passed) => {
      const api = attempt(0.005, initial);
      result(api, before, !passed);
      finish(api, "L", next, "exit");
      result(api, after, passed);
    },
  );
  it.each([
    [0.005, "0.79", "0.8", 0.79995, 0.8, true],
    [0.005, "0.8", "0.79", 0.8, 0.79995, false],
    [0.05, "0.79", "0.8", 0.7995, 0.8, true],
    [0.05, "0.8", "0.79", 0.8, 0.7995, false],
  ] as const)(
    "gates Choice at weight %s from L=%s to %s",
    (weight, initial, next, before, after, allowed) => {
      const api = attempt(weight, initial, true);
      result(api, before, !allowed, "X");
      finish(api, "L", next, "{target=menu}choice");
      api.reset();
      enter(api, "menu");
      const prediction = api.GetValue("adl.nav.request_valid.choice.{target=Q}");
      // Use a separate exit history so leaving the menu cannot refresh the gate.
      const host = attempt(weight, initial, true);
      finish(host, "L", next, "exit");
      const choice = host.processNavigationRequest("choice", "Q");
      expect.soft(prediction).toBe(String(allowed));
      expect.soft(choice).toBe(allowed);
      expect.soft(host.adl.sequencing.activityTree.currentActivity?.id === "Q").toBe(allowed);
      result(api, after, allowed, "X");
    },
  );
  it("tracks 30 consecutive small increments without drift", () => {
    const api = attempt(0.005, "0.5");
    // 0.995 * 0.8 + 0.005 * 0.5
    result(api, 0.7985, false);
    for (let step = 1; step <= 30; step++) {
      if (step > 1) {
        expect(api.processNavigationRequest("choice", "L")).toBe(true);
        api.reset();
      }
      finish(api, "L", (0.5 + step * 0.015).toFixed(3), "exit");
    }
    // L ends at 0.95, adding 30 * 0.000075 to the initial mean.
    // The weighted sum for 0.80075 rounds up one ULP in binary64.
    result(api, 0.8007500000000001, true);
  });
  it("preserves the retry result in a new player", () => {
    const saved = retry("exit").serializeSequencingState();
    const api = player(course());
    expect(api.deserializeSequencingState(saved)).toBe(true);
    result(api, 0.5, false);
  });
  it("repairs a stale saved root on the next unscored SCO exit", () => {
    const saved = JSON.parse(retry("exit").serializeSequencingState());
    // Restore reads the flattened state and then the suspension snapshot.
    const flat = saved.sequencing.activityStates.R;
    const tree = saved.suspensionState.activityTree;
    for (const root of [flat, tree]) {
      Object.assign(root, {
        objectiveNormalizedMeasure: 0.75,
        objectiveSatisfiedStatus: true,
        successStatus: "passed",
      });
    }
    for (const primary of [flat.objectives.primary, tree.primaryObjective]) {
      Object.assign(primary, { normalizedMeasure: 0.75, satisfiedStatus: true });
    }
    const api = player(course());
    expect(api.deserializeSequencingState(JSON.stringify(saved))).toBe(true);
    result(api, 0.75, true);
    expect(api.processNavigationRequest("choice", "S1")).toBe(true);
    api.reset();
    finish(api, "S1", null, "exit");
    result(api, 0.5, false);
  });
  it("restores a mapped cluster before its parent when CMI changes trigger rollup", () => {
    const map = (read: boolean) => [
      {
        targetObjectiveID: "shared",
        readSatisfiedStatus: false,
        writeSatisfiedStatus: false,
        readNormalizedMeasure: read,
        writeNormalizedMeasure: !read,
      },
    ];
    const writer = node("W", [], undefined, 0);
    writer.primaryObjective!.mapInfo = map(false);
    const mapped = node("M", [
      node("B", [node("H", [], undefined, 0.995), node("L", [], undefined, 0.005)]),
    ]);
    mapped.primaryObjective!.mapInfo = map(true);
    const api = new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencing: { activityTree: node("R", [writer, mapped], 0.8), autoRollupOnCMIChange: true },
    });
    expect(api.processNavigationRequest("start")).toBe(true);
    finish(api, "W", "0.8", "{target=H}choice");
    api.reset();
    finish(api, "H", "0.8", "{target=L}choice");
    api.reset();
    finish(api, "L", "0.8", "{target=L}choice");
    api.reset();
    enter(api, "L");
    expect(api.SetValue("cmi.score.scaled", "0.79")).toBe("true");
    expect(api.adl.sequencing.activityTree.getActivity("B")!.objectiveNormalizedMeasure).toBe(
      0.79995,
    );
    result(api, 0.8, true);
  });
  it("evaluates each ancestor once through the root on a stable deep path", () => {
    const ids = Array.from({ length: 32 }, (_, i) => "A" + i);
    const api = start(ids.reduce((child, id) => node(id, [child]), node("leaf")));
    const leaf = api.adl.sequencing.activityTree.getActivity("leaf")!;
    const process = new RollupProcess();
    process.overallRollupProcess(leaf);
    const spy = vi.spyOn(process, "rollupActivity");
    const affected = process.overallRollupProcess(leaf);
    expect(spy.mock.calls.map(([activity]) => activity.id)).toEqual(ids);
    expect(affected.map((activity) => activity.id)).toEqual(["A0"]);
  });
});
