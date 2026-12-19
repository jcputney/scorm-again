import { afterEach, describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RandomizationTiming,
  SelectionTiming,
} from "../../src/cmi/scorm2004/sequencing/sequencing_controls";
import type { ActivitySettings } from "../../src/types/sequencing_types";

const leaf = (id: string, isAvailable = true) => ({ id, title: id, isAvailable });
const off = leaf("b", false);
const a = leaf("a");
const c = leaf("c");
const cluster = (children: ActivitySettings[]) => ({
  ...leaf("group"),
  sequencingControls: { flow: true, choice: true },
  children,
});

function start(
  children: ActivitySettings[],
  controls: ActivitySettings["sequencingControls"] = {},
) {
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: {
        ...cluster(children),
        id: "root",
        sequencingControls: { flow: true, choice: true, ...controls },
      },
    },
  });
  expect(api.Initialize("")).toBe("true");
  return api;
}

function move(api: Scorm2004API, direction: "continue" | "previous", target: string) {
  const before = structuredClone(api.adl.sequencing.activityTree);
  expect(api.GetValue("adl.nav.request_valid." + direction)).toBe("true");
  const buttons = api
    .getSequencingService()!
    .getOverallSequencingProcess()!
    .getNavigationLookAhead();
  expect(buttons[direction === "continue" ? "continueEnabled" : "previousEnabled"]).toBe(true);
  expect(api.previewNavigationRequest(direction)).toMatchObject({
    outcome: "allowed",
    targetActivityId: target,
  });
  expect(structuredClone(api.adl.sequencing.activityTree)).toEqual(before);
  expect(api.processNavigationRequest(direction)).toBe(true);
  expect(api.getSequencingState().currentActivity.id).toBe(target);
}

afterEach(() => vi.restoreAllMocks());

describe("flow past activities switched off by the LMS", () => {
  it("starts at the first available child and finishes after the last", () => {
    const api = start([off, a, leaf("last", false)]);
    expect(api.getSequencingState().currentActivity?.id).toBe("a");
    expect(api.previewNavigationRequest("continue")).toMatchObject({
      endSequencingSession: true,
      targetActivityId: null,
    });
    const ended = vi.fn();
    api.setSequencingEventListeners({ onSequencingSessionEnd: ended });
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    expect(api.SetValue("cmi.score.scaled", "0.9")).toBe("true");
    expect(api.Commit("")).toBe("true");
    const root = api.getSequencingState().currentActivity.parent;
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(ended).toHaveBeenCalledOnce();
    expect(root.objectiveNormalizedMeasure).toBeCloseTo(0.3);
    expect(root).toMatchObject({ completionStatus: "completed", successStatus: "passed" });
  });

  it.each([
    ["one activity", [off]],
    ["two activities", [off, leaf("another", false)]],
    ["a switched-off cluster", [{ ...cluster([leaf("inside")]), isAvailable: false }]],
    ["a cluster with no available children", [cluster([off])]],
  ] as const)("passes %s in both directions", (_, middle) => {
    const api = start([a, ...middle, c]);
    move(api, "continue", "c");
    move(api, "previous", "a");
  });

  it("enters a nested cluster from either side", () => {
    const api = start([a, cluster([off, leaf("inside"), leaf("tail", false)]), c]);
    move(api, "continue", "inside");
    move(api, "continue", "c");
    move(api, "previous", "inside");
    move(api, "previous", "a");
  });

  it("enters a chosen cluster at its first available child", () => {
    const api = start([a, cluster([off, c])]);
    expect(api.processNavigationRequest("choice", "group")).toBe(true);
    expect(api.getSequencingState().currentActivity.id).toBe("c");
  });

  it.each(["choice", "jump"] as const)("refuses %s to the switched-off child", (request) => {
    const api = start([a, off, c]);
    expect(api.GetValue(`adl.nav.request_valid.${request}.{target=b}`)).toBe("false");
    expect(api.processNavigationRequest(request, "b")).toBe(false);
  });

  it("ignores the stop rule of a switched-off activity on Choice", () => {
    const stop: ActivitySettings = {
      ...off,
      sequencingRules: {
        preConditionRules: [
          { action: "stopForwardTraversal", conditions: [{ condition: "always" }] },
        ],
      },
    };
    const api = start([a, stop, c]);
    expect(api.GetValue("adl.nav.request_valid.choice.{target=c}")).toBe("true");
    expect(api.processNavigationRequest("choice", "c")).toBe(true);
    expect(api.getSequencingState().currentActivity.id).toBe("c");
  });

  it.each(["next", "far"])("constrains Choice past a switched-off activity to %s", (target) => {
    const group = cluster([a]);
    group.sequencingControls = { flow: true, choice: true, constrainChoice: true };
    const api = start([group, off, leaf("next"), leaf("far")]);
    const allowed = target === "next";
    expect(api.GetValue(`adl.nav.request_valid.choice.{target=${target}}`)).toBe(String(allowed));
    expect(api.processNavigationRequest("choice", target)).toBe(allowed);
  });

  it("still blocks Previous in a forward-only cluster", () => {
    const api = start([a, off, c], { forwardOnly: true });
    move(api, "continue", "c");
    expect(api.GetValue("adl.nav.request_valid.previous")).toBe("false");
    expect(api.processNavigationRequest("previous")).toBe(false);
  });

  it.each([RandomizationTiming.ONCE, RandomizationTiming.ON_EACH_NEW_ATTEMPT])(
    "keeps the shuffled order for %s",
    (randomizationTiming) => {
      vi.spyOn(Math, "random").mockReturnValue(0);
      const api = start([a, off, c], { randomizeChildren: true, randomizationTiming });
      const root = api.getSequencingState().currentActivity.parent;
      const order = root.getAvailableChildren().map((child: ActivitySettings) => child.id);
      expect(api.getSequencingState().currentActivity.id).toBe("c");
      expect(order).toEqual(["b", "c", "a"]);
      expect(api.previewNavigationRequest("continue").outcome).toBe("unknown");
      expect(api.GetValue("adl.nav.request_valid.continue")).toBe("true");
      expect(api.processNavigationRequest("continue")).toBe(true);
      expect(api.getSequencingState().currentActivity.id).toBe("a");
      expect(api.GetValue("adl.nav.request_valid.previous")).toBe("true");
      expect(api.processNavigationRequest("previous")).toBe(true);
      expect(api.getSequencingState().currentActivity.id).toBe("c");
      expect(root.getAvailableChildren().map((child: ActivitySettings) => child.id)).toEqual(order);
    },
  );

  it.each([SelectionTiming.ONCE, SelectionTiming.ON_EACH_NEW_ATTEMPT])(
    "keeps the selected count for %s",
    (selectionTiming) => {
      vi.spyOn(Math, "random").mockReturnValue(0);
      const api = start([a, off, c, leaf("d")], { selectionTiming, selectCount: 2 });
      const root = api.getSequencingState().currentActivity.parent;
      expect(root.getAvailableChildren().map((child: ActivitySettings) => child.id)).toEqual([
        "a",
        "c",
      ]);
      expect(api.processNavigationRequest("continue")).toBe(true);
      expect(api.getSequencingState().currentActivity.id).toBe("c");
      expect(root.getAvailableChildren()).toHaveLength(2);
    },
  );

  it.each([true, false])("loads a saved list when availability changes (legacy %s)", (legacy) => {
    for (const wasOn of [true, false]) {
      const saved = JSON.parse(start([a, leaf("b", wasOn), c]).serializeSequencingState());
      if (legacy) delete saved.suspensionState;
      const api = start([a, leaf("b", !wasOn), c]);
      api.reset();
      expect(api.deserializeSequencingState(JSON.stringify(saved))).toBe(true);
      expect(api.Initialize("")).toBe("true");
      if (wasOn) {
        expect(api.GetValue("adl.nav.request_valid.choice.{target=b}")).toBe("false");
        expect(api.GetValue("adl.nav.request_valid.jump.{target=b}")).toBe("false");
      }
      move(api, "continue", wasOn || legacy ? "c" : "b");
    }
  });

  it("resumes a learner suspended in an activity that is now switched off", () => {
    const first = start([a, leaf("b"), c]);
    move(first, "continue", "b");
    first.reset();
    first.Initialize("");
    first.SetValue("cmi.exit", "suspend");
    first.SetValue("adl.nav.request", "suspendAll");
    expect(first.Terminate("")).toBe("true");

    const second = new Scorm2004API({
      logLevel: 5,
      sequencing: {
        activityTree: {
          ...cluster([a, off, c]),
          id: "root",
        },
      },
    });
    expect(second.deserializeSequencingState(first.serializeSequencingState())).toBe(true);
    expect(second.processNavigationRequest("resumeAll")).toBe(true);
    expect(second.getSequencingState().currentActivity.id).toBe("b");
    expect(second.processNavigationRequest("continue")).toBe(true);
    expect(second.getSequencingState().currentActivity.id).toBe("c");
    expect(second.processNavigationRequest("previous")).toBe(true);
    expect(second.getSequencingState().currentActivity.id).toBe("a");
  });

  describe("when the LMS switches off the part that the learner is in", () => {
    const relaunch = (before: ActivitySettings[], after: ActivitySettings[]) => {
      const first = start(before);
      expect(first.processNavigationRequest("choice", "b")).toBe(true);
      const second = new Scorm2004API({
        logLevel: 5,
        sequencing: { activityTree: { ...cluster(after), id: "root" } },
      });
      expect(second.deserializeSequencingState(first.serializeSequencingState())).toBe(true);
      expect(second.Initialize("")).toBe("true");
      return second;
    };

    it.each([
      ["continue", "c"],
      ["previous", "a"],
    ] as const)("leaves a switched-off cluster on %s", (direction, target) => {
      const group = cluster([leaf("x"), leaf("b"), leaf("y")]);
      const api = relaunch([a, group, c], [a, { ...group, isAvailable: false }, c]);
      move(api, direction, target);
    });

    it.each(["next", "far"])("constrains Choice past its other children to %s", (target) => {
      const inner = {
        ...cluster([leaf("b")]),
        id: "inner",
        sequencingControls: { flow: true, choice: true, constrainChoice: true },
      };
      const group = cluster([inner, leaf("x")]);
      const rest = [leaf("next"), leaf("far")];
      const api = relaunch([group, ...rest], [{ ...group, isAvailable: false }, ...rest]);
      const allowed = target === "next";
      expect(api.GetValue(`adl.nav.request_valid.choice.{target=${target}}`)).toBe(String(allowed));
      expect(api.processNavigationRequest("choice", target)).toBe(allowed);
    });

    it("does not leave the cluster that a rule retries", () => {
      const always = (action: string) => ({
        postConditionRules: [{ action, conditions: [{ condition: "always" }] }],
      });
      const group = (available: boolean) =>
        ({
          ...cluster([{ ...leaf("b", available), sequencingRules: always("exitParent") }]),
          sequencingRules: always("retry"),
        }) as ActivitySettings;
      const api = relaunch([a, group(true), c], [a, group(false), c]);
      expect(api.processNavigationRequest("continue")).toBe(false);
      expect(api.getSequencingState().currentActivity?.id).not.toBe("c");
    });
  });
});
